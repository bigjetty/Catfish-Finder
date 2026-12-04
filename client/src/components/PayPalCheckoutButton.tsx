import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

declare global {
  namespace JSX {
    interface IntrinsicElements {
      "paypal-button": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      >;
    }
  }
}

interface PayPalCheckoutButtonProps {
  amount: string;
  currency: string;
  tier: string;
  variant?: "default" | "outline";
  className?: string;
}

export default function PayPalCheckoutButton({
  amount,
  currency,
  tier,
  variant = "default",
  className = "",
}: PayPalCheckoutButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const checkoutRef = useRef<any>(null);

  const createOrder = async () => {
    const orderPayload = {
      amount: amount,
      currency: currency,
      intent: "CAPTURE",
    };
    const response = await fetch("/paypal/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orderPayload),
    });
    const output = await response.json();
    if (output.error) {
      throw new Error(output.error);
    }
    return { orderId: output.id };
  };

  const captureOrder = async (orderId: string) => {
    const response = await fetch(`/paypal/order/${orderId}/capture`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });
    const data = await response.json();
    return data;
  };

  const onApprove = async (data: any) => {
    console.log("onApprove", data);
    const orderData = await captureOrder(data.orderId);
    console.log("Capture result", orderData);
    if (orderData.status === "COMPLETED") {
      window.location.href = `/checkout/success?provider=paypal&order_id=${data.orderId}&tier=${tier}`;
    }
  };

  const onCancel = async (data: any) => {
    console.log("onCancel", data);
    setIsLoading(false);
  };

  const onError = async (data: any) => {
    console.log("onError", data);
    setIsLoading(false);
    setError("Payment failed. Please try again.");
  };

  useEffect(() => {
    const checkBackendAndLoadSDK = async () => {
      try {
        const response = await fetch("/paypal/setup");
        
        if (!response.ok) {
          setError("Payment unavailable");
          return;
        }
        
        const data = await response.json();
        
        if (data.error || !data.clientToken) {
          setError("Payment not configured");
          return;
        }
        
        const clientToken = data.clientToken;
        
        if (!(window as any).paypal) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = import.meta.env.PROD
              ? "https://www.paypal.com/web-sdk/v6/core"
              : "https://www.sandbox.paypal.com/web-sdk/v6/core";
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("SDK load failed"));
            document.body.appendChild(script);
          });
        }
        
        if (!(window as any).paypal) {
          setError("Payment unavailable");
          return;
        }
        
        const sdkInstance = await (window as any).paypal.createInstance({
          clientToken,
          components: ["paypal-payments"],
        });

        const paypalCheckout = sdkInstance.createPayPalOneTimePaymentSession({
          onApprove,
          onCancel,
          onError,
        });

        checkoutRef.current = paypalCheckout;
        setIsInitialized(true);
      } catch (e) {
        console.error("Failed to initialize PayPal", e);
        setError("Payment unavailable");
      }
    };

    checkBackendAndLoadSDK();
  }, []);

  const handleClick = async () => {
    if (!checkoutRef.current) {
      setError("Payment system not ready");
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const checkoutOptionsPromise = createOrder();
      await checkoutRef.current.start(
        { paymentFlow: "auto" },
        checkoutOptionsPromise,
      );
    } catch (e: any) {
      console.error("Checkout error:", e);
      setError(e.message || "Payment failed");
      setIsLoading(false);
    }
  };

  if (error) {
    return (
      <Button 
        variant={variant} 
        className={className}
        disabled
        data-testid={`button-paypal-${tier}`}
      >
        {error}
      </Button>
    );
  }

  return (
    <Button
      ref={buttonRef}
      variant={variant}
      className={`w-full ${className}`}
      onClick={handleClick}
      disabled={isLoading || !isInitialized}
      data-testid={`button-paypal-${tier}`}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Processing...
        </>
      ) : !isInitialized ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Loading...
        </>
      ) : (
        'Pay with PayPal'
      )}
    </Button>
  );
}
