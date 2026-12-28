import { Link, useParams, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { type ProfileScan, type RiskLevel } from "@shared/schema";
import { 
  Shield, 
  ArrowLeft,
  CheckCircle,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Camera,
  Clock,
  Users,
  Activity,
  AlertCircle,
  ThumbsUp,
  Search
} from "lucide-react";

// Jesse Dec 28: score bands get real color — 65+ green (good),
// 41-64 yellow (caution), 40 or lower red (high risk).
const riskColors: Record<RiskLevel, { bg: string; text: string; border: string; ring: string }> = {
  low: { bg: "bg-green-500/15", text: "text-green-400", border: "border-green-500", ring: "shadow-[0_0_24px_rgba(34,197,94,0.45)]" },
  medium: { bg: "bg-yellow-400/10", text: "text-yellow-300", border: "border-yellow-400", ring: "shadow-[0_0_24px_rgba(250,204,21,0.35)]" },
  high: { bg: "bg-red-600/20", text: "text-red-400", border: "border-red-500", ring: "shadow-[0_0_24px_rgba(239,68,68,0.45)]" },
};

const riskLabels: Record<RiskLevel, string> = {
  low: "Low Risk",
  medium: "Medium Risk",
  high: "High Risk",
};

const statusIcons = {
  verified: <CheckCircle className="h-4 w-4 text-green-400" />,
  warning: <AlertTriangle className="h-4 w-4 text-yellow-300" />,
  not_checked: <HelpCircle className="h-4 w-4 text-muted-foreground" />,
};

const statusLabels = {
  verified: "Verified",
  warning: "Warning",
  not_checked: "Not checked",
};

function ResultsSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-4">
            <Skeleton className="h-20 w-20 rounded-full" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-8 w-24" />
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardContent className="pt-6">
            <Skeleton className="h-4 w-32 mb-4" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <Skeleton className="h-4 w-32 mb-4" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function Results() {
  const { id } = useParams<{ id: string }>();
  const searchString = useSearch();
  const isTrialResult = new URLSearchParams(searchString).get('trial') === '1';

  const { data: scan, isLoading, error } = useQuery<ProfileScan>({
    queryKey: ["/api/scan", id],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
            <Link href="/">
              <div className="flex items-center gap-2 cursor-pointer">
                <Shield className="h-8 w-8 text-primary" />
                <span className="font-bold text-xl">Catfish Finder</span>
              </div>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-6 py-12">
          <ResultsSkeleton />
        </main>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
            <Link href="/">
              <div className="flex items-center gap-2 cursor-pointer">
                <Shield className="h-8 w-8 text-primary" />
                <span className="font-bold text-xl">Catfish Finder</span>
              </div>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-6 py-12">
          <Card>
            <CardContent className="py-12 text-center">
              <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">Results Not Found</h2>
              <p className="text-muted-foreground mb-6">
                We couldn't find the verification results you're looking for.
              </p>
              <Link href="/scan">
                <Button data-testid="button-new-scan">
                  <Search className="h-4 w-4 mr-2" />
                  Start New Scan
                </Button>
              </Link>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const risk = riskColors[scan.riskLevel];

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

      <main className="max-w-4xl mx-auto px-6 py-12">
        <Link href="/scan">
          <Button variant="ghost" className="mb-6" data-testid="button-back">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Scan Another Profile
          </Button>
        </Link>

        {/* Main Result Card */}
        <Card className="mb-6" data-testid="card-main-result">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <div className={`w-24 h-24 rounded-full ${risk.bg} ${risk.border} ${risk.ring} border-4 flex items-center justify-center shrink-0`}>
                <span className={`text-3xl font-bold ${risk.text}`}>
                  {scan.verificationScore}
                </span>
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <h1 className="text-2xl font-bold" data-testid="text-username">@{scan.username}</h1>
                  <Badge variant="secondary" data-testid="badge-platform">
                    {scan.platform}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mb-3 break-all" data-testid="text-profile-url">
                  {scan.profileUrl}
                </p>
                <Badge 
                  className={`${risk.bg} ${risk.text} ${risk.border} border`}
                  data-testid="badge-risk-level"
                >
                  {scan.riskLevel === "low" && <CheckCircle className="h-3 w-3 mr-1" />}
                  {scan.riskLevel === "medium" && <AlertTriangle className="h-3 w-3 mr-1" />}
                  {scan.riskLevel === "high" && <XCircle className="h-3 w-3 mr-1" />}
                  {riskLabels[scan.riskLevel]}
                </Badge>
                {scan.insufficientData && (
                  <div className="mt-3 rounded-md border-2 border-red-500 bg-red-500/10 p-3" data-testid="banner-insufficient-data">
                    <p className="font-bold text-red-400">Insufficient data — score capped at {scan.scoreCap ?? scan.verificationScore}</p>
                    <p className="text-sm text-zinc-300">
                      Too few checks could run for a trust score. Unchecked is not the same as clean.
                      Enter the followers / following / posts / joined date and paste the bio from the profile, then scan again.
                    </p>
                  </div>
                )}
                {scan.confidence && (
                  <p className="text-sm font-medium mt-2" data-testid="text-confidence">
                    Confidence: {scan.confidence} — {scan.checkedCount} of {scan.totalChecks} checks actually ran.
                    Anything not checked is labeled Not checked, never guessed.
                  </p>
                )}
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Verification Score</div>
                <div className="w-48">
                  <Progress 
                    value={scan.verificationScore} 
                    className="h-3 mt-2"
                    indicatorClassName={
                      scan.verificationScore <= 40
                        ? "bg-red-500"
                        : scan.verificationScore < 65
                          ? "bg-yellow-400"
                          : "bg-green-500"
                    }
                    data-testid="progress-score"
                  />
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {scan.verificationScore}/100
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* How Your Score Was Calculated */}
        {scan.scoreBreakdown && (
          <Card className="mb-6" data-testid="card-score-breakdown">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">How Your Score Was Calculated</CardTitle>
              <CardDescription>
                Every profile starts at 100 points. Points are deducted for each red flag we find — here is exactly where points were lost.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between items-center p-3 rounded-md bg-muted/50">
                  <span className="font-medium">Starting score</span>
                  <span className="font-bold">100</span>
                </div>
                {scan.scoreBreakdown.length === 0 && (
                  <div className="flex justify-between items-center p-3 rounded-md bg-white/5 border border-white/25">
                    <span className="font-medium">No deductions — no red flags found</span>
                    <span className="font-bold text-green-400">0 points lost</span>
                  </div>
                )}
                {scan.scoreBreakdown.map((deduction, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center gap-3 p-3 rounded-md bg-red-500/10 border border-red-500/20"
                    data-testid={`row-deduction-${index}`}
                  >
                    <div>
                      <div className="font-medium">{deduction.label}</div>
                      <div className="text-sm text-muted-foreground">{deduction.detail}</div>
                    </div>
                    <span className="font-bold text-red-500 shrink-0">{deduction.points} points</span>
                  </div>
                ))}
                <div className="flex justify-between items-center p-3 rounded-md bg-primary/10 border border-primary/20">
                  <span className="font-medium">Final verification score</span>
                  <span className="font-bold">{scan.verificationScore} / 100</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-2 gap-6 mb-6">
          {/* Account Metrics */}          <Card data-testid="card-account-metrics">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5 text-primary" />
                Profile Figures
              </CardTitle>
              <CardDescription>
                Source: {scan.accountMetrics.source}. Blank means not known — we do not invent numbers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Account Age</span>
                </div>
                <span className="font-medium" data-testid="text-account-age">{scan.accountMetrics.accountAge ?? "Not checked"}</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Followers</span>
                </div>
                <span className="font-medium" data-testid="text-followers">{scan.accountMetrics.followerCount?.toLocaleString() ?? "Not checked"}</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Following</span>
                </div>
                <span className="font-medium" data-testid="text-following">{scan.accountMetrics.followingCount?.toLocaleString() ?? "Not checked"}</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Posts</span>
                </div>
                <span className="font-medium" data-testid="text-posts">{scan.accountMetrics.postCount ?? "Not checked"}</span>
              </div>
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Engagement Rate</span>
                </div>
                <span className="font-medium" data-testid="text-engagement">{scan.accountMetrics.engagementRate !== null ? `${scan.accountMetrics.engagementRate.toFixed(1)}%` : "Not checked"}</span>
              </div>
            </CardContent>
          </Card>

          {/* Image / deep checks — not wired up yet, labeled honestly */}
          <Card data-testid="card-image-analysis">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Camera className="h-5 w-5 text-primary" />
                Photo & Deep Checks
              </CardTitle>
              <CardDescription>
                Coming later. Until a real photo check is wired up, these say
                Not checked — we will not invent match counts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm">Reverse Image Matches</span>
                <Badge variant="outline" data-testid="badge-image-matches">Not checked</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Possible Stock Photo</span>
                <Badge variant="outline" data-testid="badge-stock-photo">Not checked</Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Face Detected</span>
                <Badge variant="outline" data-testid="badge-face-detected">Not checked</Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Data Points */}
        <Card className="mb-6" data-testid="card-data-points">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg">Verification Data Points</CardTitle>
            <CardDescription>
              Each check labeled Verified, Warning, or Not checked — with where the information came from
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {scan.dataPoints.map((point, index) => (
                <div 
                  key={index}
                  className="flex items-center justify-between p-3 rounded-md bg-muted/50"
                  data-testid={`row-datapoint-${index}`}
                >
                  <div className="flex items-center gap-3">
                    {statusIcons[point.status]}
                    <div>
                      <div className="font-medium">{point.name}</div>
                      <div className="text-sm text-muted-foreground">{point.description}</div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <Badge variant="outline">
                      {statusLabels[point.status]}
                    </Badge>
                    <span className="text-[11px] text-muted-foreground">{point.source}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Red Flags */}
          {scan.redFlags.length > 0 && (
            <Card data-testid="card-red-flags">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2 text-red-500">
                  <AlertCircle className="h-5 w-5" />
                  Red Flags ({scan.redFlags.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {scan.redFlags.map((flag, index) => (
                    <li 
                      key={index}
                      className="flex items-start gap-2 text-sm"
                      data-testid={`text-red-flag-${index}`}
                    >
                      <XCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Positive Signs */}
          {scan.greenFlags.length > 0 && (
            <Card data-testid="card-positive-signs">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2 text-green-400">
                  <ThumbsUp className="h-5 w-5" />
                  Positive Signs ({scan.greenFlags.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {scan.greenFlags.map((flag, index) => (
                    <li 
                      key={index}
                      className="flex items-start gap-2 text-sm"
                      data-testid={`text-positive-sign-${index}`}
                    >
                      <CheckCircle className="h-4 w-4 text-green-400 shrink-0 mt-0.5" />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 mt-8">
          <Link href="/scan" className="flex-1">
            <Button variant="outline" className="w-full" data-testid="button-scan-another">
              <Search className="h-4 w-4 mr-2" />
              Scan Another Profile
            </Button>
          </Link>
          <Button 
            variant="secondary" 
            className="flex-1"
            onClick={() => window.print()}
            data-testid="button-print-report"
          >
            Save Report
          </Button>
        </div>

        {/* Free trial used — pick a plan to keep going */}
        {isTrialResult && (
          <Card className="mt-6 border-primary/40 bg-primary/5" data-testid="card-trial-upgrade">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">That was your free trial — try it on us</CardTitle>
              <CardDescription>
                You have used your one free verification. Pick a plan to keep verifying profiles.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link href="/#pricing">
                  <Button variant="outline" className="w-full" data-testid="button-trial-plan-basic">
                    Basic — $2.99/month
                  </Button>
                </Link>
                <Link href="/#pricing">
                  <Button variant="outline" className="w-full" data-testid="button-trial-plan-standard">
                    Pro — $4.99/month
                  </Button>
                </Link>
                <Link href="/#pricing">
                  <Button variant="outline" className="w-full" data-testid="button-trial-plan-premium">
                    Premium — $7.99/month
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
