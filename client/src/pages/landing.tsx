import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { 
  Shield, 
  Search, 
  CheckCircle, 
  AlertTriangle, 
  Users, 
  Clock, 
  Camera, 
  Activity,
  Lock,
  Eye,
  ChevronRight,
  Star,
  Fish
} from "lucide-react";
import { SiInstagram, SiFacebook, SiTiktok, SiLinkedin, SiSnapchat } from "react-icons/si";
import { tierConfig, subscriptionTiers, type SubscriptionTier } from "@shared/schema";
// Stripe Payment Links (live account: Catfish-Finder). One link per plan.
const stripeLinks: Record<SubscriptionTier, string> = {
  basic: "https://buy.stripe.com/6oUaEZ8LZfVMfAtedkaR200",
  standard: "https://buy.stripe.com/aFadRb1jxcJAcoh2uCaR201",
  premium: "https://buy.stripe.com/eVqfZj4vJgZQdsl4CKaR202",
};
import { ownerPhoto } from "@/assets/owner-photo";

function AnimatedFishLogo({ className = "" }: { className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 100 130" className="h-full w-full">
        {/* Fishing line from top */}
        <line 
          x1="35" y1="0" x2="35" y2="45" 
          stroke="currentColor" 
          strokeWidth="1.5" 
          className="text-muted-foreground"
        />
        {/* Hook */}
        <path 
          d="M35 45 L35 58 Q35 65 28 68 Q22 70 24 76 L27 73" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.5" 
          strokeLinecap="round"
          className="text-muted-foreground"
        />
        {/* Animated hooked catfish */}
        <g className="animate-swim" style={{ transformOrigin: '50px 95px' }}>
          {/* Catfish body - flat wide head tapering to tail */}
          <path 
            d="M20 85 
               Q15 90 15 95 
               Q15 100 20 105 
               L30 108 
               Q50 112 70 105 
               Q80 100 85 95 
               Q80 90 70 85 
               Q50 78 30 82 
               Z" 
            className="fill-primary"
          />
          {/* Dorsal fin */}
          <path 
            d="M45 78 Q50 68 55 78" 
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            className="text-primary"
          />
          {/* Forked tail */}
          <path 
            d="M85 95 L98 82 Q95 95 98 108 Z" 
            className="fill-primary"
          />
          {/* Pectoral fin */}
          <path 
            d="M35 100 Q30 108 38 110" 
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="text-primary"
          />
          {/* Eye */}
          <circle cx="25" cy="92" r="4" className="fill-primary-foreground" />
          <circle cx="25" cy="92" r="2" className="fill-foreground" />
          {/* Long barbels (whiskers) - the key catfish feature */}
          <path d="M18 88 Q8 82 2 78" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary" />
          <path d="M18 92 Q6 90 0 88" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary" />
          <path d="M18 96 Q10 100 4 105" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary" />
          <path d="M20 100 Q14 108 10 115" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-primary" />
          {/* Hook connection point */}
          <circle cx="22" cy="85" r="2.5" className="fill-muted-foreground" />
        </g>
      </svg>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AnimatedFishLogo className="h-8 w-8 md:h-10 md:w-10 lg:h-12 lg:w-12" />
            <span className="font-bold text-xl" data-testid="text-logo">Catfish Finder</span>
          </div>
          <nav className="hidden md:flex items-center gap-8">
            <a href="#how-it-works" className="text-muted-foreground hover:text-foreground transition-colors" data-testid="link-how-it-works">How It Works</a>
            <a href="#features" className="text-muted-foreground hover:text-foreground transition-colors" data-testid="link-features">Features</a>
            <a href="#platforms" className="text-muted-foreground hover:text-foreground transition-colors" data-testid="link-platforms">Platforms</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a href="/scan">
              <Button data-testid="button-get-started">Get Started</Button>
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-background" />
        <div className="absolute top-4 left-4 md:left-8 lg:left-12 z-10" data-testid="img-logo-hero">
          <AnimatedFishLogo className="h-16 w-16 md:h-24 md:w-24 lg:h-32 lg:w-32 xl:h-40 xl:w-40" />
        </div>
        <div className="relative max-w-7xl mx-auto px-6 py-24 md:py-32">
          <div className="max-w-3xl mx-auto text-center">
            <Badge variant="secondary" className="mb-6" data-testid="badge-hero">
              <Shield className="h-3 w-3 mr-1" />
              Trusted Profile Verification
            </Badge>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6" data-testid="text-hero-title">
              Protect Yourself From{" "}
              <span className="text-primary">Fake Profiles</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto" data-testid="text-hero-description">
              Paste a profile, copy the figures it shows, and we check them for impersonator red flags — parody accounts, VIP pitches, money asks, brand-new accounts. Every score shows its work.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href="/scan">
                <Button size="lg" className="w-full sm:w-auto" data-testid="button-start-verification">
                  Start Verification
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </a>
              <Button variant="outline" size="lg" className="w-full sm:w-auto" data-testid="button-learn-more">
                Learn More
              </Button>
            </div>
            <div className="flex items-center justify-center gap-6 mt-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-red-500" />
                <span>First scan free</span>
              </div>
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 text-red-500" />
                <span>We show our work — unknowns labeled, never guessed</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-card/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-how-it-works-title">
              How It Works
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              A straight answer in three simple steps
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <Card className="text-center" data-testid="card-step-1">
              <CardContent className="pt-8 pb-6">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                  <Search className="h-8 w-8 text-primary" />
                </div>
                <div className="text-sm font-medium text-primary mb-2">Step 1</div>
                <h3 className="text-xl font-semibold mb-3">Enter Profile URL</h3>
                <p className="text-muted-foreground">
                  Paste the @username or profile link, plus the bio and figures shown on the profile — optional, but they make the check stronger
                </p>
              </CardContent>
            </Card>
            <Card className="text-center" data-testid="card-step-2">
              <CardContent className="pt-8 pb-6">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                  <Activity className="h-8 w-8 text-primary" />
                </div>
                <div className="text-sm font-medium text-primary mb-2">Step 2</div>
                <h3 className="text-xl font-semibold mb-3">Real Checks Run</h3>
                <p className="text-muted-foreground">
                  Bio red-flag scan, username pattern, account-age and follower math, and a cross-platform username sweep. Anything we can't check is labeled Not checked
                </p>
              </CardContent>
            </Card>
            <Card className="text-center" data-testid="card-step-3">
              <CardContent className="pt-8 pb-6">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                  <Shield className="h-8 w-8 text-primary" />
                </div>
                <div className="text-sm font-medium text-primary mb-2">Step 3</div>
                <h3 className="text-xl font-semibold mb-3">Get Results</h3>
                <p className="text-muted-foreground">
                  A 0–100 score with every deduction shown, each check labeled Verified, Warning, or Not checked — with its source
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-features-title">
              What We Analyze
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Plain checks, plainly labeled. No invented numbers, ever
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card data-testid="card-feature-images">
              <CardContent className="pt-6">
                <Camera className="h-10 w-10 text-primary mb-4" />
                <h3 className="font-semibold mb-2">Bio Red-Flag Scan</h3>
                <p className="text-sm text-muted-foreground">
                  Parody / fan-account labels, VIP pitches, gift-card and crypto asks, move-to-WhatsApp pushes, manager gatekeepers
                </p>
              </CardContent>
            </Card>
            <Card data-testid="card-feature-activity">
              <CardContent className="pt-6">
                <Activity className="h-10 w-10 text-primary mb-4" />
                <h3 className="font-semibold mb-2">Cross-Platform Sweep</h3>
                <p className="text-sm text-muted-foreground">
                  The same username checked across Instagram, TikTok, X, Threads, Facebook, YouTube, Reddit, Telegram and more
                </p>
              </CardContent>
            </Card>
            <Card data-testid="card-feature-age">
              <CardContent className="pt-6">
                <Clock className="h-10 w-10 text-primary mb-4" />
                <h3 className="font-semibold mb-2">Account Age & Posts</h3>
                <p className="text-sm text-muted-foreground">
                  Joined date and post count from the profile — brand-new accounts claiming to be established people get flagged
                </p>
              </CardContent>
            </Card>
            <Card data-testid="card-feature-connections">
              <CardContent className="pt-6">
                <Users className="h-10 w-10 text-primary mb-4" />
                <h3 className="font-semibold mb-2">Follower Ratio</h3>
                <p className="text-sm text-muted-foreground">
                  Followers vs following from the profile figures — bought-follower and follow-back-farm patterns get flagged
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Trust Section */}
      <section className="py-20 bg-card/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-6" data-testid="text-trust-title">
                Know Who You're Really Talking To
              </h2>
              <p className="text-muted-foreground mb-6">
                Built by someone who deals with impersonators every day. Catfish Finder checks what can really be checked, labels what can't, and never dresses a guess up as verified.
              </p>
              <ul className="space-y-4">
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                  <span>Catch parody and fan accounts hiding in plain sight</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                  <span>Spot VIP, gift-card, and crypto money pitches in the bio</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                  <span>Every score shows its work — each deduction explained</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-red-500 mt-0.5 shrink-0" />
                  <span>Unknowns labeled Not checked — we don't invent numbers</span>
                </li>
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Card className="p-6 text-center" data-testid="card-stat-verified">
                <div className="text-4xl font-bold text-primary mb-2">Free</div>
                <div className="text-sm text-muted-foreground">First Scan</div>
              </Card>
              <Card className="p-6 text-center" data-testid="card-stat-detected">
                <div className="text-4xl font-bold text-destructive mb-2">12</div>
                <div className="text-sm text-muted-foreground">Platforms Swept</div>
              </Card>
              <Card className="p-6 text-center" data-testid="card-stat-accuracy">
                <div className="text-4xl font-bold text-red-500 mb-2">0</div>
                <div className="text-sm text-muted-foreground">Invented Numbers</div>
              </Card>
              <Card className="p-6 text-center" data-testid="card-stat-platforms">
                <div className="text-4xl font-bold text-primary mb-2">100</div>
                <div className="text-sm text-muted-foreground">Point Score, Work Shown</div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Platforms Section */}
      <section id="platforms" className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-platforms-title">
              Supported Platforms
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Check profiles from the platforms impersonators actually use
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-8 items-center">
            <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <SiInstagram className="h-12 w-12" />
              <span className="text-sm">Instagram</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <SiFacebook className="h-12 w-12" />
              <span className="text-sm">Facebook</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <SiTiktok className="h-12 w-12" />
              <span className="text-sm">TikTok</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <SiLinkedin className="h-12 w-12" />
              <span className="text-sm">LinkedIn</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <SiSnapchat className="h-12 w-12" />
              <span className="text-sm">Snapchat</span>
            </div>
            <div className="flex flex-col items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <Users className="h-12 w-12" />
              <span className="text-sm">Dating Apps</span>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-card/50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-pricing-title">
              Choose Your Plan
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Select the protection level that fits your needs
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {subscriptionTiers.map((tierKey) => {
              const tier = tierConfig[tierKey];
              const isPopular = tierKey === 'standard';
              return (
                <Card 
                  key={tierKey} 
                  className={`relative flex flex-col ${isPopular ? 'border-primary border-2 mt-4 md:mt-0' : ''}`}
                  data-testid={`card-pricing-${tierKey}`}
                >
                  {isPopular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10">
                      <Badge className="bg-primary text-primary-foreground whitespace-nowrap">Most Popular</Badge>
                    </div>
                  )}
                  <CardContent className="pt-8 pb-6">
                    <div className="text-center mb-6">
                      <h3 className="text-xl font-bold mb-2">{tier.name}</h3>
                      <div className="text-4xl font-bold mb-2">
                        ${tier.price.toFixed(2)}
                        <span className="text-base font-normal text-muted-foreground">/month</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{tier.description}</p>
                    </div>
                    <ul className="space-y-3 mb-6">
                      {tier.features.map((feature, index) => (
                        <li key={index} className="flex items-start gap-2 text-sm">
                          <CheckCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={isPopular ? "default" : "outline"}
                      data-testid={`button-stripe-${tierKey}`}
                      onClick={() => window.open(stripeLinks[tierKey], "_blank", "noopener,noreferrer")}
                    >
                      Subscribe — ${tier.price.toFixed(2)}/mo
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-primary text-primary-foreground">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <Lock className="h-16 w-16 mx-auto mb-6 opacity-90" />
          <h2 className="text-3xl md:text-4xl font-bold mb-4" data-testid="text-cta-title">
            Ready to Verify a Profile?
          </h2>
          <p className="text-lg opacity-90 mb-8 max-w-2xl mx-auto">
            First scan is free. See the red flags — and exactly how the score was calculated — before you trust anybody.
          </p>
          <a href="/scan">
            <Button 
              size="lg" 
              variant="secondary"
              className="bg-white text-primary hover:bg-white/90"
              data-testid="button-cta-verify"
            >
              <Eye className="h-5 w-5 mr-2" />
              Verify a Profile Now
            </Button>
          </a>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-12">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <AnimatedFishLogo className="h-8 w-8 md:h-10 md:w-10" />
              <span className="font-semibold" data-testid="img-logo-footer">Catfish Finder</span>
            </div>
            <div className="flex items-center gap-3">
              <img
                src={ownerPhoto}
                alt="Jesse W Adams"
                className="h-11 w-11 rounded-full object-cover"
                data-testid="img-owner-photo"
              />
              <span className="text-sm text-muted-foreground">
                Created by <span className="font-medium text-foreground">Jesse W Adams</span>
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <a href="#" className="hover:text-foreground transition-colors">Privacy</a>
              <a href="#" className="hover:text-foreground transition-colors">Terms</a>
              <a href="#" className="hover:text-foreground transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
