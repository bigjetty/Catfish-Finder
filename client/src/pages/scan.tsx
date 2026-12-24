import { Link, useLocation, useSearch } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ThemeToggle } from "@/components/theme-toggle";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getDeviceId } from "@/lib/queryClient";
import { insertScanRequestSchema, platforms, subscriptionTiers, tierConfig, type InsertScanRequest, type ProfileScan, type SubscriptionTier } from "@shared/schema";
import { 
  Shield, 
  Search, 
  ArrowLeft, 
  Loader2,
  AlertCircle,
  Info,
  CheckCircle,
  Crown,
  Zap
} from "lucide-react";
import { SiInstagram, SiFacebook, SiTiktok, SiLinkedin, SiSnapchat, SiWhatsapp, SiTelegram, SiSignal } from "react-icons/si";

interface UsageInfo {
  tier: SubscriptionTier;
  dailyUsed: number;
  monthlyUsed: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  canScan: boolean;
  remainingToday: number | null;
  remainingThisMonth: number | null;
}

const ADMIN_CODE = "catfish finder admin";

const platformIcons: Record<string, JSX.Element> = {
  instagram: <SiInstagram className="h-4 w-4" />,
  facebook: <SiFacebook className="h-4 w-4" />,
  tiktok: <SiTiktok className="h-4 w-4" />,
  linkedin: <SiLinkedin className="h-4 w-4" />,
  snapchat: <SiSnapchat className="h-4 w-4" />,
  whatsapp: <SiWhatsapp className="h-4 w-4" />,
  telegram: <SiTelegram className="h-4 w-4" />,
  signal: <SiSignal className="h-4 w-4" />,
  zangi: <SiTelegram className="h-4 w-4" />,
};

const platformLabels: Record<string, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  twitter: "X (Twitter)",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  "dating-app": "Dating App",
  snapchat: "Snapchat",
  whatsapp: "What's Up App",
  telegram: "Telegram",
  signal: "Signal",
  zangi: "Zangi",
  other: "Other Platform",
};

interface ServerSubscriptionStatus {
  hasSubscription: boolean;
  tier?: string;
  expiresAt?: number;
}

interface SweepHit {
  platform: string;
  username: string;
  url: string;
  status: "found" | "not_found" | "unknown";
}

function UsernameSweep() {
  const [sweepName, setSweepName] = useState("");
  const sweepMutation = useMutation({
    mutationFn: async (username: string) => {
      const res = await apiRequest("POST", "/api/username-sweep", { username });
      return res.json() as Promise<{ summary: string; results: SweepHit[]; foundCount: number }>;
    },
  });
  const found = sweepMutation.data?.results.filter((r) => r.status === "found") ?? [];
  const unknown = sweepMutation.data?.results.filter((r) => r.status === "unknown") ?? [];
  return (
    <Card className="mt-6" data-testid="card-username-sweep">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5" />
          Cross-Platform Username Check
        </CardTitle>
        <CardDescription>
          One username, checked across Instagram, TikTok, X, Threads, Facebook,
          YouTube, Reddit, Telegram and more — plus close spelling variations
          impersonators squat. No more looking each platform up by hand.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex gap-2">
          <Input
            placeholder="Enter username (e.g. johndoe)"
            value={sweepName}
            onChange={(e) => setSweepName(e.target.value)}
            data-testid="input-sweep-username"
          />
          <Button
            type="button"
            disabled={sweepMutation.isPending || sweepName.trim().length < 2}
            onClick={() => sweepMutation.mutate(sweepName.trim())}
            data-testid="button-sweep"
          >
            {sweepMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}
          </Button>
        </div>
        {sweepMutation.isError && (
          <p className="text-sm text-destructive mt-3">Sweep failed. Please try again.</p>
        )}
        {sweepMutation.data && (
          <div className="mt-4 space-y-3">
            <p className="text-sm">{sweepMutation.data.summary}</p>
            {found.length > 0 && (
              <ul className="space-y-1 text-sm">
                {found.map((r) => (
                  <li key={`${r.platform}-${r.username}`} className="flex items-center gap-2">
                    <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />
                    <a href={r.url} target="_blank" rel="noreferrer" className="underline">
                      {r.platform}: @{r.username}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            {unknown.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Could not check (platform blocked the lookup): {[...new Set(unknown.map((r) => r.platform))].join(", ")}.
                Open those by hand if they matter.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Found means the username exists there — always compare the face.
              Same name with a different face is the impersonator tell.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Scan() {
  const [, setLocation] = useLocation();
  const searchString = useSearch();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [codeInput, setCodeInput] = useState("");
  const [isAdmin, setIsAdmin] = useState(() => {
    return localStorage.getItem('catfish_admin') === 'true';
  });

  // Promo code (server-validated): a redeemed code grants free scans.
  // The server is the source of truth — the browser only mirrors it.
  // promoJustApplied is an optimistic flag so the page doesn't redirect
  // to pricing in the moment between redeeming and the status refetch.
  const [promoJustApplied, setPromoJustApplied] = useState(false);

  // One free trial scan ("Try it on us"). The browser flag mirrors the
  // server-side record so the gate works instantly; the server is the
  // source of truth and enforces the one-scan limit.
  const FREE_TRIAL_KEY = 'cf_free_scan_used';
  const [freeTrialUsed, setFreeTrialUsed] = useState(() => {
    return localStorage.getItem(FREE_TRIAL_KEY) === 'true';
  });

  // Check subscription status from server
  const { data: subscriptionStatus, isLoading: subscriptionLoading } = useQuery<ServerSubscriptionStatus>({
    queryKey: ['/api/subscription/status'],
    enabled: !isAdmin,
  });

  // Check whether this visitor has already used their one free trial scan
  const { data: trialStatus } = useQuery<{ trialUsed: boolean }>({
    queryKey: ['/api/trial/status'],
    enabled: !isAdmin,
  });

  // Check whether this visitor has a redeemed promo code
  const { data: promoStatus, isLoading: promoLoading } = useQuery<{ hasPromo: boolean; code: string | null }>({
    queryKey: ['/api/promo/status'],
    enabled: !isAdmin,
  });

  // Server is the source of truth for trial usage: if it says the trial was
  // used, mirror that into the browser flag.
  useEffect(() => {
    if (trialStatus?.trialUsed && !freeTrialUsed) {
      setFreeTrialUsed(true);
      localStorage.setItem(FREE_TRIAL_KEY, 'true');
    }
  }, [trialStatus, freeTrialUsed, FREE_TRIAL_KEY]);

  const hasSubscription = !!subscriptionStatus?.hasSubscription;
  const hasPromo = !!promoStatus?.hasPromo || promoJustApplied;
  const promoLabel = promoStatus?.code || null;
  const trialUsed = trialStatus ? trialStatus.trialUsed : freeTrialUsed;
  const isTrialMode = !isAdmin && !hasSubscription && !hasPromo && !trialUsed;

  useEffect(() => {
    localStorage.setItem('catfish_admin', isAdmin ? 'true' : 'false');
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) return;
    if (subscriptionLoading || promoLoading) return;
    if (!subscriptionStatus) return;
    // Subscribed users and promo-code holders always have access. Visitors
    // without a subscription get one free trial scan; once it is used they
    // go to pricing.
    if (subscriptionStatus.hasSubscription) return;
    if (hasPromo) return;
    if (!trialUsed) return;
    setLocation('/#pricing');
  }, [isAdmin, subscriptionLoading, promoLoading, subscriptionStatus, hasPromo, trialUsed, setLocation]);
  
  const urlParams = new URLSearchParams(searchString);
  const tierFromUrl = urlParams.get('tier') as SubscriptionTier | null;
  const defaultTier: SubscriptionTier = (tierFromUrl && subscriptionTiers.includes(tierFromUrl)) 
    ? tierFromUrl 
    : (subscriptionStatus?.tier as SubscriptionTier) || 'basic';

  const handleCodeApply = async () => {
    // Jesse's own admin code still works as before (client-side).
    if (codeInput.toLowerCase().trim() === ADMIN_CODE) {
      setIsAdmin(true);
      toast({
        title: "Code Applied",
        description: "You now have free access to all features.",
      });
      return;
    }
    // Promo codes are validated on the server so they can't be faked
    // by editing local storage or client state.
    try {
      const res = await fetch("/api/promo/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-session-id": getDeviceId() },
        body: JSON.stringify({ code: codeInput }),
        credentials: "include",
      });
      const result = await res.json();
      if (res.ok && result.valid) {
        setPromoJustApplied(true);
        setCodeInput("");
        queryClient.invalidateQueries({ queryKey: ['/api/promo/status'] });
        toast({
          title: "Promo Code Applied",
          description: result.message || "You now have free scans.",
        });
      } else {
        toast({
          title: "Invalid Code",
          description: result.message || "That code is not recognized. Please check and try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Invalid Code",
        description: "That code is not recognized. Please check and try again.",
        variant: "destructive",
      });
    }
  };
  
  const form = useForm<InsertScanRequest>({
    resolver: zodResolver(insertScanRequestSchema),
    defaultValues: {
      profileUrl: "",
      platform: "instagram",
      tier: defaultTier,
      displayName: "",
      bio: "",
      joinedDate: "",
    },
  });
  
  const selectedTier = form.watch('tier') || defaultTier;

  // Fetch usage info for the selected tier
  const { data: usageInfo, isLoading: usageLoading, refetch: refetchUsage } = useQuery<UsageInfo>({
    queryKey: ['/api/usage', selectedTier],
    enabled: !isAdmin && !hasPromo,
    staleTime: 0, // Always refetch to get current usage
    refetchOnMount: true,
  });

  const scanMutation = useMutation({
    mutationFn: async (data: InsertScanRequest): Promise<ProfileScan & { usage?: UsageInfo; trial?: boolean; promo?: boolean }> => {
      const response = await apiRequest("POST", "/api/scan", data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to scan profile");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/usage', selectedTier] });
      if (data.trial) {
        setFreeTrialUsed(true);
        localStorage.setItem(FREE_TRIAL_KEY, 'true');
      }
      toast({
        title: "Scan Complete",
        description: "Profile verification results are ready.",
      });
      setLocation(data.trial ? `/results/${data.id}?trial=1` : `/results/${data.id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Scan Failed",
        description: error.message || "Unable to scan profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertScanRequest) => {
    if (!isAdmin && !hasPromo && !isTrialMode && usageInfo && !usageInfo.canScan) {
      toast({
        title: "Limit Reached",
        description: "You've used all your scans. Upgrade your plan for more.",
        variant: "destructive",
      });
      return;
    }
    scanMutation.mutate(data);
  };

  if (!isAdmin && subscriptionLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAdmin && !hasPromo && subscriptionStatus && !subscriptionStatus.hasSubscription && trialUsed) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Redirecting to pricing...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer">
              <Shield className="h-8 w-8 text-primary" />
              <span className="font-bold text-xl" data-testid="text-logo">Catfish Finder</span>
            </div>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-12">
        <Link href="/">
          <Button variant="ghost" className="mb-6" data-testid="button-back">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </Link>

        <Card data-testid="card-scan-form">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-6 w-6 text-primary" />
              Verify a Profile
            </CardTitle>
            <CardDescription>
              Enter the profile URL you want to verify. We'll analyze multiple data points 
              to assess the authenticity of the account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {isAdmin && (
                  <div className="bg-green-500/20 border-2 border-green-500 rounded-md p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Crown className="h-6 w-6 text-green-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-green-600 dark:text-green-400">Admin Mode Active</p>
                        <p className="text-sm text-muted-foreground">Free access to all features</p>
                      </div>
                    </div>
                    <Button 
                      type="button" 
                      variant="destructive" 
                      size="sm"
                      onClick={() => {
                        setIsAdmin(false);
                        localStorage.removeItem('catfish_admin');
                        toast({
                          title: "Admin Mode Disabled",
                          description: "You are now using regular subscription mode.",
                        });
                        refetchUsage();
                      }}
                      data-testid="button-clear-admin"
                    >
                      Exit Admin Mode
                    </Button>
                  </div>
                )}

                {hasPromo && !isAdmin && (
                  <div className="bg-green-500/20 border-2 border-green-500 rounded-md p-4 flex items-center gap-3" data-testid="banner-promo-active">
                    <Crown className="h-6 w-6 text-green-500 shrink-0" />
                    <div>
                      <p className="font-semibold text-green-600 dark:text-green-400">Promo Code Active{promoLabel ? ` — ${promoLabel}` : ""}</p>
                      <p className="text-sm text-muted-foreground">Free scans unlocked</p>
                    </div>
                  </div>
                )}

                {!isAdmin && !hasPromo && (
                  <div className="bg-muted/30 border border-border rounded-md p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Crown className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">Promo code</span>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter code..."
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        className="flex-1"
                        data-testid="input-promo-code"
                      />
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={handleCodeApply}
                        data-testid="button-apply-code"
                      >
                        Apply
                      </Button>
                    </div>
                  </div>
                )}

                {isTrialMode && (
                  <div className="bg-primary/10 border border-primary/20 rounded-md p-4 flex items-start gap-3" data-testid="banner-free-trial">
                    <Zap className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium mb-1">Try it on us — your first verification is free</p>
                      <p className="text-muted-foreground">
                        Run one full scan and see the complete results, including the score breakdown.
                        After this free scan, pick a plan to keep verifying profiles.
                      </p>
                    </div>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="tier"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan {isAdmin && <Badge variant="secondary" className="ml-2">Free for Admin</Badge>}</FormLabel>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {subscriptionTiers.map((tierKey) => {
                          const tier = tierConfig[tierKey];
                          const isSelected = field.value === tierKey;
                          return (
                            <button
                              key={tierKey}
                              type="button"
                              onClick={() => field.onChange(tierKey)}
                              className={`p-4 rounded-md border text-center transition-colors ${
                                isSelected 
                                  ? 'border-primary bg-primary/10' 
                                  : 'border-border hover:border-primary/50'
                              }`}
                              data-testid={`button-tier-${tierKey}`}
                            >
                              <div className="font-semibold">{tier.name}</div>
                              {isAdmin ? (
                                <div className="text-lg font-bold text-green-500">FREE</div>
                              ) : (
                                <div className="text-lg font-bold">{tier.priceLabel}</div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="platform"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Platform</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-platform">
                            <SelectValue placeholder="Select a platform" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {platforms.map((platform) => (
                            <SelectItem key={platform} value={platform} data-testid={`option-platform-${platform}`}>
                              <div className="flex items-center gap-2">
                                {platformIcons[platform]}
                                <span>{platformLabels[platform]}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="profileUrl"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username or profile link</FormLabel>
                      <div className="flex gap-2">
                        <FormControl>
                          <Input
                            placeholder="Paste @username or profile link"
                            {...field}
                            onChange={(e) => {
                              field.onChange(e);
                              const v = e.target.value.toLowerCase();
                              const map: [string, string][] = [
                                ["instagram.com", "instagram"], ["tiktok.com", "tiktok"],
                                ["x.com", "twitter"], ["twitter.com", "twitter"],
                                ["t.me", "telegram"], ["telegram", "telegram"],
                                ["threads.net", "threads"], ["facebook.com", "facebook"],
                                ["snapchat.com", "snapchat"], ["youtube.com", "youtube"],
                                ["reddit.com", "reddit"], ["signal", "signal"], ["zangi", "zangi"],
                              ];
                              const hit = map.find(([k]) => v.includes(k));
                              if (hit) form.setValue("platform", hit[1] as never);
                            }}
                            data-testid="input-username"
                          />
                        </FormControl>
                        <Button
                          type="button"
                          variant="outline"
                          data-testid="button-paste-username"
                          onClick={async () => {
                            try {
                              const text = await navigator.clipboard.readText();
                              if (text) {
                                field.onChange(text.trim());
                                const v = text.toLowerCase();
                                const map: [string, string][] = [
                                  ["instagram.com", "instagram"], ["tiktok.com", "tiktok"],
                                  ["x.com", "twitter"], ["twitter.com", "twitter"],
                                  ["t.me", "telegram"], ["threads.net", "threads"],
                                  ["facebook.com", "facebook"], ["snapchat.com", "snapchat"],
                                  ["youtube.com", "youtube"], ["reddit.com", "reddit"],
                                ];
                                const hit = map.find(([k]) => v.includes(k));
                                if (hit) form.setValue("platform", hit[1] as never);
                              }
                            } catch {
                              /* clipboard blocked; long-press paste still works */
                            }
                          }}
                        >
                          Paste
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Copy the @username or the profile link from the app, tap Paste — platform fills in by itself.
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />


                {/* Optional profile figures — copied from the profile being
                    checked. Labeled "you entered" on the results; anything
                    left blank is labeled Not checked, never guessed. */}
                <div className="rounded-md border border-border p-4 space-y-4">
                  <div>
                    <p className="font-medium text-sm">From the profile — optional, makes the check stronger</p>
                    <p className="text-xs text-muted-foreground">
                      Copy what the profile shows. We check exactly those figures and label them
                      "you entered" — we never invent numbers. Leave blank and that check is
                      labeled Not checked.
                    </p>
                  </div>
                  <FormField
                    control={form.control}
                    name="displayName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name shown on profile</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g. Jennifer Joanna Aniston" {...field} value={field.value ?? ""} data-testid="input-display-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Bio text shown on profile</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Paste the bio exactly as it reads — parody labels, VIP pitches and money asks get flagged" rows={3} {...field} value={field.value ?? ""} data-testid="input-bio" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <FormField
                      control={form.control}
                      name="followers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Followers shown on profile</FormLabel>
                          <FormControl>
                            <Input inputMode="numeric" placeholder="e.g. 1353" {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value)} data-testid="input-followers" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="following"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Following shown on profile</FormLabel>
                          <FormControl>
                            <Input inputMode="numeric" placeholder="e.g. 100" {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value)} data-testid="input-following" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="posts"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Posts shown on profile</FormLabel>
                          <FormControl>
                            <Input inputMode="numeric" placeholder="e.g. 99" {...field} value={field.value ?? ""} onChange={(e) => field.onChange(e.target.value)} data-testid="input-posts" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="joinedDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Joined date shown on profile</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g. September 2026" {...field} value={field.value ?? ""} data-testid="input-joined" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Usage indicator */}
                {!isAdmin && !hasPromo && !isTrialMode && usageLoading && (
                  <div className="rounded-md p-4 flex items-center gap-3 bg-muted/50 border border-border">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">Checking scan limits...</span>
                  </div>
                )}
                {!isAdmin && !hasPromo && !isTrialMode && !usageLoading && usageInfo && (
                  <div className={`rounded-md p-4 flex items-start gap-3 ${
                    usageInfo.canScan 
                      ? 'bg-primary/10 border border-primary/20' 
                      : 'bg-destructive/10 border border-destructive/20'
                  }`}>
                    <Zap className={`h-5 w-5 shrink-0 mt-0.5 ${
                      usageInfo.canScan ? 'text-primary' : 'text-destructive'
                    }`} />
                    <div className="text-sm">
                      <p className="font-medium mb-1">
                        {usageInfo.canScan ? 'Scans Remaining' : 'Limit Reached'}
                      </p>
                      {usageInfo.dailyLimit !== null ? (
                        <p className="text-muted-foreground">
                          <span className="font-semibold text-foreground">{usageInfo.remainingToday}</span> of {usageInfo.dailyLimit} scans left today
                        </p>
                      ) : usageInfo.monthlyLimit !== null ? (
                        <p className="text-muted-foreground">
                          <span className="font-semibold text-foreground">{usageInfo.remainingThisMonth}</span> of {usageInfo.monthlyLimit} scans left this month
                        </p>
                      ) : null}
                      {!usageInfo.canScan && (
                        <Link href="/#pricing">
                          <Button variant="outline" size="sm" className="mt-2" data-testid="button-upgrade-plan">
                            Upgrade Plan
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                <div className="bg-muted/50 rounded-md p-4 flex items-start gap-3">
                  <Info className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                  <div className="text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">
                      {tierConfig[selectedTier].name} Plan includes:
                    </p>
                    <ul className="space-y-1">
                      {tierConfig[selectedTier].features.map((feature, index) => (
                        <li key={index} className="flex items-center gap-2">
                          <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full"
                  disabled={scanMutation.isPending || (!isTrialMode && !hasPromo && usageLoading) || (!isAdmin && !hasPromo && !isTrialMode && usageInfo && !usageInfo.canScan)}
                  data-testid="button-submit-scan"
                >
                  {scanMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analyzing Profile...
                    </>
                  ) : usageLoading && !isAdmin && !hasPromo && !isTrialMode ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Checking Limits...
                    </>
                  ) : !isAdmin && !hasPromo && !isTrialMode && usageInfo && !usageInfo.canScan ? (
                    <>
                      <AlertCircle className="h-4 w-4 mr-2" />
                      Limit Reached - Upgrade to Continue
                    </>
                  ) : isTrialMode ? (
                    <>
                      <Search className="h-4 w-4 mr-2" />
                      Try It Free
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4 mr-2" />
                      Start Verification
                    </>
                  )}
                </Button>
              </form>
            </Form>

            {scanMutation.isError && (
              <div className="mt-4 p-4 bg-destructive/10 border border-destructive/20 rounded-md flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-destructive">Scan Failed</p>
                  <p className="text-sm text-muted-foreground">
                    {scanMutation.error?.message || "Unable to analyze this profile. Please check the URL and try again."}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <UsernameSweep />
      </main>
    </div>
  );
}
