import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";

interface PayPalMeButtonProps {
  amount: string;
  tier: string;
  variant?: "default" | "outline";
  className?: string;
}

export default function PayPalMeButton({
  amount,
  tier,
  variant = "default",
  className = "",
}: PayPalMeButtonProps) {
  const [, setLocation] = useLocation();

  const handleClick = () => {
    setLocation(`/checkout?tier=${tier}`);
  };

  return (
    <Button
      variant={variant}
      className={`w-full ${className}`}
      onClick={handleClick}
      data-testid={`button-paypal-${tier}`}
    >
      Subscribe for ${amount}/mo
    </Button>
  );
}
