import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, ArrowLeft, Shield, ExternalLink, AlertCircle } from "lucide-react";
import { tierConfig, subscriptionTiers, type SubscriptionTier } from "@shared/schema";

export default function Checkout() {
  const [, setLocation] = useLocation();
  
  const params = new URLSearchParams(window.location.search);
  const initialTier = params.get("tier") as SubscriptionTier | null;
  
  const [selectedTier, setSelectedTier] = useState<SubscriptionTier | null>(
    initialTier && tierConfig[initialTier] ? initialTier : null
  );
  
  // Payments go to the Catfish-Finder business PayPal account.
  const paypalBusinessEmail = "bigjetty6@gmail.com";

  const handlePayWithPayPal = () => {
    if (!selectedTier) return;
    const tier = tierConfig[selectedTier];
    // Recurring monthly subscription via PayPal Payments Standard.
    const params = new URLSearchParams({
      cmd: "_xclick-subscriptions",
      business: paypalBusinessEmail,
      item_name: `Catfish-Finder ${tier.name} Plan`,
      a3: tier.price.toFixed(2),
      p3: "1",
      t3: "M",
      src: "1",
      currency_code: "USD",
    });
    window.open(`https://www.paypal.com/cgi-bin/webscr?${params.toString()}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Button 
          variant="ghost" 
          className="mb-6"
          onClick={() => setLocation("/")}
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>

        <Card data-testid="card-checkout">
          <CardHeader className="text-center border-b">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Shield className="h-6 w-6 text-primary" />
              <span className="font-bold text-lg">Catfish Finder</span>
            </div>
            <CardTitle className="text-2xl">Choose Your Plan</CardTitle>
            <p className="text-muted-foreground mt-2">
              Select a plan below to see what's included
            </p>
          </CardHeader>
          
          <CardContent className="pt-6">
            {/* Plan Selection Buttons */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              {subscriptionTiers.map((tierKey) => {
                const tier = tierConfig[tierKey];
                const isSelected = selectedTier === tierKey;
                return (
                  <Button
                    key={tierKey}
                    variant={isSelected ? "default" : "outline"}
                    className="flex flex-col h-auto py-4"
                    onClick={() => setSelectedTier(tierKey)}
                    data-testid={`button-select-${tierKey}`}
                  >
                    <span className="font-bold">{tier.name}</span>
                    <span className="text-sm opacity-80">${tier.price.toFixed(2)}/mo</span>
                  </Button>
                );
              })}
            </div>

            {/* Selected Plan Details */}
            {selectedTier && tierConfig[selectedTier] && (
              <div className="bg-card border rounded-lg p-6 mb-6">
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div>
                    <Badge variant="secondary" className="mb-2">{tierConfig[selectedTier].name} Plan</Badge>
                    <h3 className="text-xl font-bold">{tierConfig[selectedTier].name} Subscription</h3>
                    <p className="text-muted-foreground">{tierConfig[selectedTier].description}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-bold">${tierConfig[selectedTier].price.toFixed(2)}</div>
                    <div className="text-sm text-muted-foreground">per month</div>
                  </div>
                </div>
                
                <div className="border-t pt-4">
                  <h4 className="font-semibold mb-3">What's Included:</h4>
                  <ul className="space-y-2">
                    {tierConfig[selectedTier].features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="h-4 w-4 text-green-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Order Summary - What You're Getting */}
            {selectedTier && tierConfig[selectedTier] && (
              <div className="bg-primary/5 border-2 border-primary rounded-lg p-6 mb-6">
                <h4 className="font-bold text-lg mb-4 text-center">Your Order Summary</h4>
                <div className="flex items-center justify-between mb-4 pb-4 border-b">
                  <span className="font-semibold text-lg">{tierConfig[selectedTier].name} Plan</span>
                  <span className="text-2xl font-bold text-primary">${tierConfig[selectedTier].price.toFixed(2)}/mo</span>
                </div>
                <div className="space-y-3">
                  <p className="font-semibold text-sm text-muted-foreground mb-2">YOU WILL GET:</p>
                  {tierConfig[selectedTier].features.map((feature, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
                      <span className="font-medium">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Instructions */}
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-amber-800 dark:text-amber-300 mb-1">Important: Add Plan Name to Payment</h4>
                  <p className="text-sm text-amber-700 dark:text-amber-400">
                    When you pay on PayPal, please add <strong>"{selectedTier ? tierConfig[selectedTier].name : 'your plan name'}"</strong> in the note/message field. 
                    This helps us activate your subscription quickly!
                  </p>
                </div>
              </div>
            </div>

            {/* Pay Button */}
            <Button 
              size="lg" 
              className="w-full text-lg py-6"
              onClick={handlePayWithPayPal}
              disabled={!selectedTier}
              data-testid="button-pay-paypal"
            >
              {selectedTier ? (
                <>
                  Pay ${tierConfig[selectedTier].price.toFixed(2)} with PayPal
                  <ExternalLink className="h-4 w-4 ml-2" />
                </>
              ) : (
                "Select a Plan Above"
              )}
            </Button>
            
            <p className="text-xs text-center text-muted-foreground mt-4">
              Secure payment processed through PayPal. After payment, send a screenshot to verify your subscription.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
