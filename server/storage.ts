import { type ProfileScan, type InsertScanRequest, type SubscriptionTier, usageLimits, usageRecords, subscriptions } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { getPromoCode } from "./promo";
import { analyzeProfile, extractUsername } from "./honest-engine";
import { lookupProfile } from "./profile-lookup";
import { sweepUsername } from "./username-sweep";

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

interface UsageRow {
  dailyCount: number;
  monthlyCount: number;
  lastDayReset: string;
  lastMonthReset: string;
}

interface SubRow {
  tier: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  expiresAt: Date;
}

// When DATABASE_URL is not set (local development / rebuild testing),
// usage + subscription markers live in memory so the app still runs
// end to end. On Render DATABASE_URL is set and Postgres is used,
// exactly as before.
const dbEnabled = !!process.env.DATABASE_URL;

export class MemStorage implements IStorage {
  private scans: Map<string, ProfileScan>;
  private memUsage: Map<string, UsageRow>;
  private memSubs: Map<string, SubRow>;

  constructor() {
    this.scans = new Map();
    this.memUsage = new Map();
    this.memSubs = new Map();
  }

  private getTodayKey(): string {
    return new Date().toISOString().split('T')[0];
  }

  private getMonthKey(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  private async getOrCreateUsageRecord(userId: string): Promise<UsageRow> {
    const today = this.getTodayKey();
    const month = this.getMonthKey();

    if (!dbEnabled) {
      let record = this.memUsage.get(userId);
      if (!record) {
        record = { dailyCount: 0, monthlyCount: 0, lastDayReset: today, lastMonthReset: month };
        this.memUsage.set(userId, record);
        return record;
      }
      if (record.lastDayReset !== today) { record.dailyCount = 0; record.lastDayReset = today; }
      if (record.lastMonthReset !== month) { record.monthlyCount = 0; record.lastMonthReset = month; }
      return record;
    }

    const existing = await db.select().from(usageRecords).where(eq(usageRecords.id, userId)).limit(1);

    if (existing.length === 0) {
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

    if (record.lastDayReset !== today) {
      record = { ...record, dailyCount: 0, lastDayReset: today };
      needsUpdate = true;
    }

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

  private async getSubRow(userId: string): Promise<SubRow | null> {
    if (!dbEnabled) return this.memSubs.get(userId) ?? null;
    const result = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    if (result.length === 0) return null;
    const row = result[0];
    return {
      tier: row.tier,
      stripeCustomerId: row.stripeCustomerId,
      stripeSubscriptionId: row.stripeSubscriptionId,
      expiresAt: row.expiresAt,
    };
  }

  private async upsertSubRow(userId: string, values: SubRow): Promise<void> {
    if (!dbEnabled) {
      this.memSubs.set(userId, values);
      return;
    }
    const existing = await db.select().from(subscriptions).where(eq(subscriptions.id, userId)).limit(1);
    if (existing.length > 0) {
      await db.update(subscriptions).set(values).where(eq(subscriptions.id, userId));
    } else {
      await db.insert(subscriptions).values({ id: userId, ...values });
    }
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

    const record = await this.getOrCreateUsageRecord(userId);
    if (!dbEnabled) {
      record.dailyCount += 1;
      record.monthlyCount += 1;
    } else {
      await db.update(usageRecords)
        .set({
          dailyCount: record.dailyCount + 1,
          monthlyCount: record.monthlyCount + 1,
          updatedAt: new Date(),
        })
        .where(eq(usageRecords.id, userId));
    }

    const updatedUsage = await this.getUsage(userId, enforcedTier);
    return { allowed: true, usage: updatedUsage };
  }

  async createScan(request: InsertScanRequest, userId: string, options?: { isTrial?: boolean }): Promise<ProfileScan> {
    const id = randomUUID();
    const tier = request.tier || 'basic';
    const username = extractUsername(request.profileUrl);

    // Real profile lookup first (X API when X_BEARER_TOKEN is set):
    // figures exactly as the profile shows them. When no lookup is
    // available, fall back to figures the user entered from the
    // profile, labeled "you entered". Never invented either way.
    const lookedUp = await lookupProfile(request.platform, username).catch(() => null);

    const entered = {
      followers: lookedUp?.followers ?? request.followers,
      following: lookedUp?.following ?? request.following,
      posts: lookedUp?.posts ?? request.posts,
      joinedDate: lookedUp?.joinedDate ?? request.joinedDate,
    };
    const statsSource = lookedUp ? lookedUp.source : "you entered";
    const bio = lookedUp?.bio ?? request.bio;
    const bioSource = lookedUp?.bio ? lookedUp.source : "bio you pasted";
    const displayName = lookedUp?.displayName ?? request.displayName;

    // Cross-platform username sweep (real HTTP checks, exact username).
    // Blocked platforms come back "unknown" and are labeled that way.
    let sweepResults;
    if (username && /^[A-Za-z0-9._]{2,30}$/.test(username)) {
      try {
        const sweep = await sweepUsername(username, { exactOnly: true });
        sweepResults = sweep.results;
      } catch {
        sweepResults = undefined;
      }
    }

    const analysis = analyzeProfile({
      profileUrlOrUsername: request.profileUrl,
      platform: request.platform,
      displayName,
      bio,
      verified: lookedUp?.verified,
      entered,
      statsSource,
      bioSource,
      sweepResults,
    });

    const scan: ProfileScan = {
      id,
      profileUrl: request.profileUrl,
      platform: request.platform,
      tier,
      scannedAt: new Date(),
      username: analysis.username || username || "unknown_user",
      verificationScore: analysis.verificationScore,
      scoreBreakdown: analysis.scoreBreakdown,
      riskLevel: analysis.riskLevel,
      confidence: analysis.confidence,
      checkedCount: analysis.checkedCount,
      scoreCap: analysis.scoreCap,
      insufficientData: analysis.insufficientData,
      totalChecks: analysis.totalChecks,
      dataPoints: analysis.dataPoints,
      imageAnalysis: analysis.imageAnalysis,
      accountMetrics: analysis.accountMetrics,
      redFlags: analysis.redFlags,
      greenFlags: analysis.greenFlags,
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
    await this.upsertSubRow(userId, { tier, stripeCustomerId, stripeSubscriptionId, expiresAt });
  }

  async getSubscription(userId: string): Promise<SubscriptionInfo | null> {
    const row = await this.getSubRow(userId);
    if (!row) return null;
    return {
      tier: row.tier,
      stripeCustomerId: row.stripeCustomerId,
      stripeSubscriptionId: row.stripeSubscriptionId,
      expiresAt: row.expiresAt,
      isActive: row.expiresAt > new Date(),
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
    const row = await this.getSubRow(userId);
    return row !== null && row.tier === 'trial';
  }

  async markTrialUsed(userId: string): Promise<void> {
    const expiredAt = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await this.upsertSubRow(userId, {
      tier: 'trial',
      stripeCustomerId: null,
      stripeSubscriptionId: 'free_trial',
      expiresAt: expiredAt,
    });
  }

  // Promo codes grant free scans. A redemption is recorded as a marker row
  // in the subscriptions table (same pattern as the free-trial marker):
  // tier 'promo', stripeSubscriptionId 'promo_<CODE>', expires far in the
  // future so it never lapses. It never counts as a paid subscription —
  // routes check for it explicitly before the subscription logic, and
  // /api/subscription/status excludes promo rows. If the visitor later buys
  // a real subscription, saveSubscription upserts this same row into the
  // paid plan (the promo marker is replaced).
  // NOTE (Dec 24, 2026): promo behavior/value untouched in the honest
  // rebuild, per Jesse's Dec 23 decision to leave it as-is.
  async hasActivePromo(userId: string): Promise<{ hasPromo: boolean; code: string | null }> {
    const row = await this.getSubRow(userId);
    if (!row) return { hasPromo: false, code: null };
    if (row.tier !== 'promo' || row.expiresAt <= new Date()) return { hasPromo: false, code: null };
    const code = (row.stripeSubscriptionId || '').replace(/^promo_/, '') || null;
    return { hasPromo: true, code };
  }

  async redeemPromoCode(userId: string, code: string): Promise<{ ok: boolean; code?: string; message: string }> {
    const promo = getPromoCode(code);
    if (!promo) {
      return { ok: false, message: "That code is not recognized. Please check and try again." };
    }

    const existing = await this.getSubRow(userId);
    if (existing) {
      // Never overwrite a real paid subscription with a promo marker.
      const isPaid = existing.tier !== 'trial' && existing.tier !== 'promo' && existing.expiresAt > new Date();
      if (isPaid) {
        return { ok: true, code: promo.code, message: "You already have an active subscription, so you're all set." };
      }
      if (existing.tier === 'promo') {
        return { ok: true, code: promo.code, message: "Promo code applied — free scans unlocked." };
      }
    }

    const farFuture = new Date();
    farFuture.setFullYear(farFuture.getFullYear() + 10);
    await this.upsertSubRow(userId, {
      tier: 'promo',
      stripeCustomerId: null,
      stripeSubscriptionId: `promo_${promo.code}`,
      expiresAt: farFuture,
    });
    return { ok: true, code: promo.code, message: "Promo code applied — free scans unlocked." };
  }
}

export const storage = new MemStorage();
