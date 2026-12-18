import { type ProfileScan, type InsertScanRequest, type Platform, type DataPoint, type ScoreDeduction, type RiskLevel, type SubscriptionTier, tierConfig, usageLimits, usageRecords, subscriptions } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { getPromoCode } from "./promo";

export interface UsageInfo {
  tier: SubscriptionTier;
  dailyUsed: number;
  monthlyUsed: number;
  dailyLimit: number | null;
  monthlyLimit: number | null;
  canScan: boolean;
  remainingToday: number | null;
  remainingThisMonth: number | null;
}

export interface SubscriptionInfo {
  tier: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  expiresAt: Date;
  isActive: boolean;
}

export interface IStorage {
  createScan(request: InsertScanRequest, userId: string, options?: { isTrial?: boolean }): Promise<ProfileScan>;
  getScan(id: string): Promise<ProfileScan | undefined>;
  getAllScans(): Promise<ProfileScan[]>;
  getUsage(userId: string, tier: SubscriptionTier): Promise<UsageInfo>;
  checkAndIncrementUsage(userId: string, tier: SubscriptionTier): Promise<{ allowed: boolean; usage: UsageInfo }>;
  saveSubscription(userId: string, tier: string, stripeCustomerId: string | null, stripeSubscriptionId: string | null): Promise<void>;
  getSubscription(userId: string): Promise<SubscriptionInfo | null>;
  hasActiveSubscription(userId: string): Promise<boolean>;
  isTrialUsed(userId: string): Promise<boolean>;
  markTrialUsed(userId: string): Promise<void>;
  redeemPromoCode(userId: string, code: string): Promise<{ ok: boolean; code?: string; message: string }>;
  hasActivePromo(userId: string): Promise<{ hasPromo: boolean; code: string | null }>;
}

function extractUsername(url: string, platform: Platform): string {
  const raw = (url || '').trim();
  // Plain username or @handle typed into the form (the common case).
  if (!raw.includes('://') && !raw.includes('/')) {
    return raw.replace(/^@/, '') || 'unknown_user';
  }
  try {
    const urlObj = new URL(raw.startsWith('http') ? raw : `https://${raw}`);
    const pathParts = urlObj.pathname.split('/').filter(Boolean);
    const first = (pathParts[0] === 'user' || pathParts[0] === 'add') ? pathParts[1] : pathParts[0];
    return (first || 'unknown_user').replace(/^@/, '');
  } catch {
    return raw.replace(/^@/, '') || 'unknown_user';
  }
}

function createSeededRandom(seed: number) {
  let state = seed;
  return (max: number): number => {
    state = (state * 1103515245 + 12345) & 0x7fffffff;
    return Math.floor((state / 0x7fffffff) * (max + 1));
  };
}

function generateMockAnalysis(url: string, platform: Platform, tier: SubscriptionTier, isTrial = false): Omit<ProfileScan, 'id' | 'profileUrl' | 'platform' | 'scannedAt' | 'tier'> {
  const username = extractUsername(url, platform);
  const tierData = tierConfig[tier];
  const includedDataPoints = tierData.dataPointsIncluded;
  
  const hash = url.split('').reduce((a, b) => {
    a = ((a << 5) - a) + b.charCodeAt(0);
    return a & a;
  }, 0);
  
  const random = createSeededRandom(Math.abs(hash) || 1);
  
  const accountAgeMonths = random(60) + 1;
  const followerCount = random(50000) + 50;
  const followingCount = random(2000) + 10;
  const postCount = random(500) + 5;
  const engagementRate = (random(100) / 10) + 0.5;
  
  const followerRatio = followerCount / (followingCount || 1);
  const isNewAccount = accountAgeMonths < 6;
  const lowPosts = postCount < 10;
  const suspiciousRatio = followerRatio < 0.1 || followerRatio > 100;
  
  const reverseImageMatches = random(15);
  const possibleStockPhoto = reverseImageMatches > 8;
  const faceDetected = random(100) > 20;
  const possibleAiPhoto = random(100) > 85;
  const limitedDataPlatform = ['signal','zangi','whatsapp','telegram'].includes(platform);
  const usernameHasManyNumbers = (username.match(/\d/g) || []).length >= 4;
  const profileComplete = random(100) > 30;
  const bioAuthentic = random(100) > 25;
  const linksVerified = random(100) > 35;
  const recentActivity = random(100) > 25;
  const followerQualityGood = random(100) > 30;
  
  let score = 100;
  if (isNewAccount) score -= 20;
  if (lowPosts) score -= 15;
  if (suspiciousRatio) score -= 25;
  if (!faceDetected) score -= 5;
  if (possibleStockPhoto) score -= 20;
  if (possibleAiPhoto) score -= 5; // vanity tax, not a catfish verdict (Jesse, Dec 18)
  if (reverseImageMatches > 8) score -= 15;
  else if (reverseImageMatches > 3) score -= 5;
  if (limitedDataPlatform) score -= 15;
  if (usernameHasManyNumbers) score -= 5;
  if (!profileComplete) score -= 5;
  if (!bioAuthentic) score -= 10;
  if (!linksVerified) score -= 5;
  if (!recentActivity) score -= 10;
  if (!followerQualityGood) score -= 10;
  if (engagementRate < 1) score -= 10;
  score = Math.max(0, Math.min(100, score));

  // Full scoring breakdown: every profile starts at 100 and points are
  // deducted for each red flag, so users can see exactly how the score was
  // calculated and why points were lost.
  const scoreBreakdown: ScoreDeduction[] = [];
  if (isNewAccount) scoreBreakdown.push({ label: 'Account created recently', points: -20, detail: `Account is only ${accountAgeMonths} months old` });
  if (lowPosts) scoreBreakdown.push({ label: 'Very few posts', points: -15, detail: `Only ${postCount} posts - limited activity` });
  if (suspiciousRatio) scoreBreakdown.push({ label: 'Suspicious follower ratio', points: -25, detail: 'Unusual follower to following ratio' });
  if (!faceDetected) scoreBreakdown.push({ label: 'No face detected in profile photo', points: -5, detail: 'No clear face visible in the profile photo' });
  if (possibleStockPhoto) scoreBreakdown.push({ label: 'Possible stock photo', points: -20, detail: 'Profile photo may be a stock or reused image' });
  if (possibleAiPhoto) scoreBreakdown.push({ label: 'Possible AI-generated photo', points: -5, detail: 'Photo may be AI-enhanced. Many real people use smoothed AI photos to look better, so this is only a small deduction unless other red flags stack up' });
  if (reverseImageMatches > 8) scoreBreakdown.push({ label: 'Photo found in many places', points: -15, detail: `Reverse image search found ${reverseImageMatches} matches` });
  else if (reverseImageMatches > 3) scoreBreakdown.push({ label: 'Photo found on multiple platforms', points: -5, detail: `Reverse image search found ${reverseImageMatches} matches` });
  if (limitedDataPlatform) scoreBreakdown.push({ label: 'Limited public data', points: -15, detail: 'This platform shares little public profile data, so the score is capped' });
  if (usernameHasManyNumbers) scoreBreakdown.push({ label: 'Username has many numbers', points: -5, detail: 'Random-looking usernames are common on fake profiles' });
  if (!profileComplete) scoreBreakdown.push({ label: 'Incomplete profile', points: -5, detail: 'Missing bio, location, or links' });
  if (!bioAuthentic) scoreBreakdown.push({ label: 'Bio looks copied or generic', points: -10, detail: 'Bio content does not look original' });
  if (!linksVerified) scoreBreakdown.push({ label: 'Links could not be verified', points: -5, detail: 'External links are missing or inactive' });
  if (!recentActivity) scoreBreakdown.push({ label: 'No recent activity', points: -10, detail: 'No recent posts or activity found' });
  if (!followerQualityGood) scoreBreakdown.push({ label: 'Low-quality followers', points: -10, detail: 'Many followers look inactive or fake' });
  if (engagementRate < 1) scoreBreakdown.push({ label: 'Very low engagement', points: -10, detail: 'Posts get unusually little engagement' });
  
  let riskLevel: RiskLevel = 'low';
  if (score < 50) riskLevel = 'high';
  else if (score < 75) riskLevel = 'medium';
  
  const allDataPoints: DataPoint[] = [
    {
      name: 'Profile Photo',
      status: 'verified',
      description: reverseImageMatches > 3 
        ? `Profile found on ${reverseImageMatches} platforms - consistent online presence` 
        : 'Profile photo analyzed',
      weight: 25,
    },
    {
      name: 'Account Age',
      status: isNewAccount ? 'suspicious' : 'verified',
      description: isNewAccount 
        ? `Account is only ${accountAgeMonths} months old` 
        : `Account has been active for ${accountAgeMonths} months`,
      weight: 20,
    },
    {
      name: 'Follower Ratio',
      status: suspiciousRatio ? 'suspicious' : 'verified',
      description: suspiciousRatio 
        ? 'Unusual follower to following ratio' 
        : 'Normal follower to following ratio',
      weight: 15,
    },
    {
      name: 'Posting Activity',
      status: lowPosts ? 'suspicious' : 'verified',
      description: lowPosts 
        ? `Only ${postCount} posts - limited activity` 
        : `${postCount} posts with regular activity`,
      weight: 15,
    },
    {
      name: 'Engagement Rate',
      status: engagementRate < 1 ? 'suspicious' : 'verified',
      description: engagementRate < 1 
        ? 'Very low engagement on posts' 
        : `${engagementRate.toFixed(1)}% engagement rate`,
      weight: 15,
    },
    {
      name: 'Profile Completeness',
      status: profileComplete ? 'verified' : 'suspicious',
      description: profileComplete ? 'Bio, location, and links provided' : 'Profile is missing details',
      weight: 10,
    },
    {
      name: 'Bio Analysis',
      status: bioAuthentic ? 'verified' : 'suspicious',
      description: bioAuthentic ? 'Bio content appears authentic' : 'Bio looks copied or generic',
      weight: 10,
    },
    {
      name: 'Link Verification',
      status: linksVerified ? 'verified' : 'suspicious',
      description: linksVerified ? 'External links verified and active' : 'Links missing or inactive',
      weight: 10,
    },
    { name: 'Photo Authenticity', status: (possibleStockPhoto || possibleAiPhoto) ? 'suspicious' : 'verified', description: possibleAiPhoto ? 'Photo may be AI-generated' : possibleStockPhoto ? 'Photo may be stock or reused' : 'Photo looks original', weight: 20 },
    { name: 'Reverse Image Search', status: reverseImageMatches > 8 ? 'suspicious' : 'verified', description: `${reverseImageMatches} reverse image matches found`, weight: 15 },
    { name: 'Username Pattern', status: usernameHasManyNumbers ? 'suspicious' : 'verified', description: usernameHasManyNumbers ? 'Username contains many numbers' : 'Username looks natural', weight: 5 },
    { name: 'Recent Activity', status: recentActivity ? 'verified' : 'suspicious', description: recentActivity ? 'Recent activity found' : 'No recent activity found', weight: 10 },
    { name: 'Follower Quality', status: followerQualityGood ? 'verified' : 'suspicious', description: followerQualityGood ? 'Followers look real and active' : 'Many followers look inactive or fake', weight: 10 },
  ];
  
  const dataPoints = allDataPoints.filter(dp => includedDataPoints.includes(dp.name));
  
  const redFlags: string[] = [];
  const greenFlags: string[] = [];
  
  if (tier !== 'basic' || isTrial) {
    if (isNewAccount) redFlags.push('Account was created recently');
    if (lowPosts) redFlags.push('Very few posts for the account age');
    if (suspiciousRatio) redFlags.push('Suspicious follower to following ratio');
    if (engagementRate < 1) redFlags.push('Engagement rate is unusually low');
    if (possibleStockPhoto) redFlags.push('Profile photo may be a stock or reused image');
    if (possibleAiPhoto) redFlags.push('Profile photo may be AI-generated');
    if (reverseImageMatches > 8) redFlags.push('Profile photo found in many places online');
    
    if (!isNewAccount) greenFlags.push('Account has been active for a significant time');
    if (!lowPosts) greenFlags.push('Regular posting activity detected');
    if (!suspiciousRatio) greenFlags.push('Healthy follower to following ratio');
    if (engagementRate >= 2) greenFlags.push('Good engagement from followers');
    if (faceDetected) greenFlags.push('Clear face visible in profile photo');
    if (reverseImageMatches > 3) greenFlags.push('Profile photo found on multiple platforms');
  }
  
  const includeImageAnalysis = tier === 'standard' || tier === 'premium';
  
  return {
    username,
    verificationScore: score,
    scoreBreakdown,
    riskLevel,
    dataPoints,
    imageAnalysis: includeImageAnalysis ? {
      reverseImageMatches,
      possibleStockPhoto,
      possibleAiPhoto,
      faceDetected,
    } : null,
    accountMetrics: {
      accountAge: `${accountAgeMonths} months`,
      followerCount,
      followingCount,
      postCount,
      engagementRate,
    },
    redFlags,
    greenFlags,
  };
}

export class MemStorage implements IStorage {
  private scans: Map<string, ProfileScan>;

  constructor() {
    this.scans = new Map();
  }

  private getTodayKey(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private async getOrCreateUsageRecord(userId: string): Promise<{ dailyCount: number; monthlyCount: number; lastDayReset: string; lastMonthReset: string }> {
    const today = this.getTodayKey();
    const month = this.getMonthKey();

    // Try to get existing record from database
    const existing = await db.select().from(usageRecords).where(eq(usageRecords.id, userId)).limit(1);
    
    if (existing.length === 0) {
      // Create new record
      const newRecord = {
        id: userId,
        dailyCount: 0,
        monthlyCount: 0,
        lastDayReset: today,
        lastMonthReset: month,
      };
      await db.insert(usageRecords).values(newRecord);
      return newRecord;
    }

    let record = existing[0];
    let needsUpdate = false;

    // Reset daily count if it's a new day
    if (record.lastDayReset !== today) {
      record = { ...record, dailyCount: 0, lastDayReset: today };
      needsUpdate = true;
    }

    // Reset monthly count if it's a new month
    if (record.lastMonthReset !== month) {
      record = { ...record, monthlyCount: 0, lastMonthReset: month };
      needsUpdate = true;
    }

    if (needsUpdate) {
      await db.update(usageRecords)
        .set({ dailyCount: record.dailyCount, monthlyCount: record.monthlyCount, lastDayReset: record.lastDayReset, lastMonthReset: record.lastMonthReset })
        .where(eq(usageRecords.id, userId));
    }

    return record;
  }

  async getUsage(userId: string, tier: SubscriptionTier): Promise<UsageInfo> {
    const record = await this.getOrCreateUsageRecord(userId);
    const limits = usageLimits[tier];

    let canScan = true;
    let remainingToday: number | null = null;
    let remainingThisMonth: number | null = null;

    if (limits.dailyLimit !== null) {
      remainingToday = Math.max(0, limits.dailyLimit - record.dailyCount);
      if (record.dailyCount >= limits.dailyLimit) {
        canScan = false;
      }
    }

    if (limits.monthlyLimit !== null) {
      remainingThisMonth = Math.max(0, limits.monthlyLimit - record.monthlyCount);
      if (record.monthlyCount >= limits.monthlyLimit) {
        canScan = false;
      }
    }

    return {
      tier,
      dailyUsed: record.dailyCount,
      monthlyUsed: record.monthlyCount,
      dailyLimit: limits.dailyLimit,
      monthlyLimit: limits.monthlyLimit,
      canScan,
      remainingToday,
      remainingThisMonth,
    };
  }

  async checkAndIncrementUsage(userId: string, tier: SubscriptionTier): Promise<{ allowed: boolean; usage: UsageInfo }> {
    // Enforce tier from subscription record, not from caller (prevents tier escalation)
    const subscription = await this.getSubscription(userId);
    const enforcedTier: SubscriptionTier = subscription?.isActive 
      ? (subscription.tier as SubscriptionTier) 
      : 'basic';
    
    const usage = await this.getUsage(userId, enforcedTier);
    
    if (!usage.canScan) {
      return { allowed: false, usage };
    }

    // Increment usage in database
    const record = await this.getOrCreateUsageRecord(userId);
    await db.update(usageRecords)
      .set({ 
        dailyCount: record.dailyCount + 1, 
        monthlyCount: record.monthlyCount + 1,
        updatedAt: new Date(),
      })
      .where(eq(usageRecords.id, userId));

    // Return updated usage with enforced tier
    const updatedUsage = await this.getUsage(userId, enforcedTier);
    return { allowed: true, usage: updatedUsage };
  }

  async createScan(request: InsertScanRequest, userId: string, options?: { isTrial?: boolean }): Promise<ProfileScan> {
    const id = randomUUID();
    const tier = request.tier || 'basic';
    const analysis = generateMockAnalysis(request.profileUrl, request.platform, tier, options?.isTrial ?? false);
    
    const scan: ProfileScan = {
      id,
      profileUrl: request.profileUrl,
      platform: request.platform,
      tier,
      scannedAt: new Date(),
      ...analysis,
    };
    
    this.scans.set(id, scan);
    return scan;
  }

  async getScan(id: string): Promise<ProfileScan | undefined> {
    return this.scans.get(id);
  }

  async getAllScans(): Promise<ProfileScan[]> {
    return Array.from(this.scans.values());
  }

  async saveSubscription(userId: string, tier: string, stripeCustomerId: string | null, stripeSubscriptionId: string | null): Promise<void> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const existing = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    
    if (existing.length > 0) {
      await db.update(subscriptions)
        .set({ 
          tier, 
          stripeCustomerId, 
          stripeSubscriptionId, 
          expiresAt,
        })
        .where(eq(subscriptions.id, userId));
    } else {
      await db.insert(subscriptions).values({
        id: userId,
        tier,
        stripeCustomerId,
        stripeSubscriptionId,
        expiresAt,
      });
    }
  }

  async getSubscription(userId: string): Promise<SubscriptionInfo | null> {
    const result = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    
    if (result.length === 0) {
      return null;
    }

    const sub = result[0];
    const isActive = sub.expiresAt > new Date();

    return {
      tier: sub.tier,
      stripeCustomerId: sub.stripeCustomerId,
      stripeSubscriptionId: sub.stripeSubscriptionId,
      expiresAt: sub.expiresAt,
      isActive,
    };
  }

  async hasActiveSubscription(userId: string): Promise<boolean> {
    const sub = await this.getSubscription(userId);
    return sub !== null && sub.isActive;
  }

  // One free trial scan ("Try it on us") is tracked with a marker row in the
  // subscriptions table. The marker expires in the past, so it never counts
  // as an active subscription; it only records that the free trial was used.
  // If the visitor later subscribes, saveSubscription upserts this same row
  // into a real paid subscription.
  async isTrialUsed(userId: string): Promise<boolean> {
    const result = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    return result.length > 0 && result[0].tier === 'trial';
  }

  async markTrialUsed(userId: string): Promise<void> {
    const expiredAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existing = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);

    if (existing.length > 0) {
      await db.update(subscriptions)
        .set({
          tier: 'trial',
          stripeCustomerId: null,
          stripeSubscriptionId: 'free_trial',
          expiresAt: expiredAt,
        })
        .where(eq(subscriptions.id, userId));
    } else {
      await db.insert(subscriptions).values({
        id: userId,
        tier: 'trial',
        stripeCustomerId: null,
        stripeSubscriptionId: 'free_trial',
        expiresAt: expiredAt,
      });
    }
  }

  // Promo codes grant free scans. A redemption is recorded as a marker row
  // in the subscriptions table (same pattern as the free-trial marker):
  // tier 'promo', stripeSubscriptionId 'promo_<CODE>', expires far in the
  // future so it never lapses. It never counts as a paid subscription —
  // routes check for it explicitly before the subscription logic, and
  // /api/subscription/status excludes promo rows. If the visitor later buys
  // a real subscription, saveSubscription upserts this same row into the
  // paid plan (the promo marker is replaced).
  async hasActivePromo(userId: string): Promise<{ hasPromo: boolean; code: string | null }> {
    const result = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    if (result.length === 0) return { hasPromo: false, code: null };
    const row = result[0];
    if (row.tier !== 'promo' || row.expiresAt <= new Date()) return { hasPromo: false, code: null };
    const code = (row.stripeSubscriptionId || '').replace(/^promo_/, '') || null;
    return { hasPromo: true, code };
  }

  async redeemPromoCode(userId: string, code: string): Promise<{ ok: boolean; code?: string; message: string }> {
    const promo = getPromoCode(code);
    if (!promo) {
      return { ok: false, message: "That code is not recognized. Please check and try again." };
    }

    const existing = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    if (existing.length > 0) {
      const row = existing[0];
      // Never overwrite a real paid subscription with a promo marker.
      const isPaid = row.tier !== 'trial' && row.tier !== 'promo' && row.expiresAt > new Date();
      if (isPaid) {
        return { ok: true, code: promo.code, message: "You already have an active subscription, so you're all set." };
      }
      if (row.tier === 'promo') {
        return { ok: true, code: promo.code, message: "Promo code applied — free scans unlocked." };
      }
    }

    const farFuture = new Date();
    farFuture.setFullYear(farFuture.getFullYear() + 10);
    const values = {
      tier: 'promo',
      stripeCustomerId: null,
      stripeSubscriptionId: `promo_${promo.code}`,
      expiresAt: farFuture,
    };
    if (existing.length > 0) {
      await db.update(subscriptions).set(values).where(eq(subscriptions.id, userId));
    } else {
      await db.insert(subscriptions).values({ id: userId, ...values });
    }
    return { ok: true, code: promo.code, message: "Promo code applied — free scans unlocked." };
  }
}

export const storage = new MemStorage();

