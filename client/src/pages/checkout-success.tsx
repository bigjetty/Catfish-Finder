import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

interface SubscriptionData {
  valid: boolean;
  tier: string;
  customerId?: string;
  subscriptionId?: string;
  orderId?: string;
  expiresAt: number;
}

export default function CheckoutSuccess() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const urlParams = new URLSearchParams(searchString);
    const provider = urlParams.get('provider');
    const orderId = urlParams.get('order_id');
    const tier = urlParams.get('tier');

    async function verifyPayPalOrder() {
      if (!orderId || !tier) {
        setStatus('error');
        setError('Missing payment information');
        return;
      }

      try {
        const response = await fetch('/api/paypal/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order_id: orderId, tier }),
        });
        const data: SubscriptionData = await response.json();

        if (data.valid) {
          localStorage.setItem('catfish_subscription', JSON.stringify({
            tier: data.tier,
            orderId: data.orderId,
            expiresAt: data.expiresAt,
            verifiedAt: Date.now(),
            provider: 'paypal',
          }));
          setStatus('success');
          setTimeout(() => {
            setLocation(`/scan?tier=${data.tier}`);
          }, 2000);
        } else {
          setStatus('error');
          setError('Payment verification failed');
        }
      } catch (err: any) {
        setStatus('error');
        setError(err.message || 'Failed to verify payment');
      }
    }

    if (provider === 'paypal' || orderId) {
      verifyPayPalOrder();
    } else {
      setStatus('error');
      setError('Invalid payment provider');
    }
  }, [searchString, setLocation]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full" data-testid="card-checkout-result">
        <CardContent className="pt-8 pb-8 text-center">
          {status === 'loading' && (
            <>
              <Loader2 className="h-16 w-16 mx-auto mb-6 animate-spin text-primary" />
              <h1 className="text-2xl font-bold mb-2" data-testid="text-status-loading">Verifying Payment...</h1>
              <p className="text-muted-foreground">Please wait while we confirm your subscription.</p>
            </>
          )}

          {status === 'success' && (
            <>
              <CheckCircle className="h-16 w-16 mx-auto mb-6 text-green-500" />
              <h1 className="text-2xl font-bold mb-2" data-testid="text-status-success">Payment Successful!</h1>
              <p className="text-muted-foreground mb-4">
                Thank you for subscribing. Redirecting you to the scanner...
              </p>
              <Loader2 className="h-5 w-5 mx-auto animate-spin text-muted-foreground" />
            </>
          )}

          {status === 'error' && (
            <>
              <AlertCircle className="h-16 w-16 mx-auto mb-6 text-destructive" />
              <h1 className="text-2xl font-bold mb-2" data-testid="text-status-error">Payment Issue</h1>
              <p className="text-muted-foreground mb-6">{error}</p>
              <Link href="/#pricing">
                <Button data-testid="button-try-again">Try Again</Button>
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
