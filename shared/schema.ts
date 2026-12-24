import { z } from "zod";
import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

// Usage tracking table
export const usageRecords = pgTable("usage_records", {
  id: text("id").primaryKey(),
  dailyCount: integer("daily_count").notNull().default(0),
  monthlyCount: integer("monthly_count").notNull().default(0),
  lastDayReset: text("last_day_reset").notNull(),
  lastMonthReset: text("last_month_reset").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUsageRecordSchema = createInsertSchema(usageRecords);
export type UsageRecord = typeof usageRecords.$inferSelect;
export type InsertUsageRecord = z.infer<typeof insertUsageRecordSchema>;

// Subscriptions table - tracks who has paid
export const subscriptions = pgTable("subscriptions", {
  id: text("id").primaryKey(), // This will be the user session/IP based ID
  tier: text("tier").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions);
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

// Subscription tiers
export const subscriptionTiers = ["basic", "standard", "premium"] as const;
export type SubscriptionTier = typeof subscriptionTiers[number];

// Usage limits per tier
export const usageLimits: Record<SubscriptionTier, {
  dailyLimit: number | null;  // null means use monthly limit
  monthlyLimit: number | null;  // null means unlimited
}> = {
  basic: { dailyLimit: 3, monthlyLimit: null },  // 3 per day
  standard: { dailyLimit: null, monthlyLimit: 100 },  // 100 per month
  premium: { dailyLimit: null, monthlyLimit: 200 },  // 200 per month
};

// Pricing configuration for each tier
export const tierConfig: Record<SubscriptionTier, {
  name: string;
  price: number;
  priceLabel: string;
  description: string;
  features: string[];
  dataPointsIncluded: string[];
}> = {
  basic: {
    name: "Basic",
    price: 2.99,
    priceLabel: "$2.99/month",
    description: "Essential checks for casual users",
    features: [
      "Bio red-flag scan (parody, VIP, money asks)",
      "Username pattern check",
      "Account age, follower ratio & posts from profile figures",
      "Score breakdown — every deduction shown",
      "3 scans per day",
    ],
    dataPointsIncluded: ["Username & platform", "Bio red-flag phrases", "Username pattern", "Account age", "Follower ratio", "Posting activity", "Cross-platform username"],
  },
  standard: {
    name: "Pro",
    price: 4.99,
    priceLabel: "$4.99/month",
    description: "More scans, same honest checks",
    features: [
      "Everything in Basic",
      "Cross-platform username sweep",
      "Red flags & positive signs, sources labeled",
      "Unknowns labeled \u2014 never guessed",
      "100 scans per month",
    ],
    dataPointsIncluded: ["Username & platform", "Bio red-flag phrases", "Username pattern", "Account age", "Follower ratio", "Posting activity", "Cross-platform username"],
  },
  premium: {
    name: "Premium",
    price: 7.99,
    priceLabel: "$7.99/month",
    description: "Most scans for power users",
    features: [
      "Everything in Pro",
      "Detailed risk assessment",
      "200 scans per month",
      "Deep photo checks coming later \u2014 not included yet",
    ],
    dataPointsIncluded: ["Username & platform", "Bio red-flag phrases", "Username pattern", "Account age", "Follower ratio", "Posting activity", "Cross-platform username"],
  },
};

// Supported platforms for profile verification
export const platforms = [
  "instagram",
  "facebook",
  "twitter",
  "tiktok",
  "linkedin",
  "dating-app",
  "snapchat",
  "whatsapp",
  "telegram",
  "signal",
  "zangi",
  "other"
] as const;

export type Platform = typeof platforms[number];

// Risk levels for profiles
export type RiskLevel = "low" | "medium" | "high";

// Individual data point for profile analysis
export interface DataPoint {
  name: string;
  // Honest statuses only: a check either really ran and passed
  // ("verified"), really ran and found a problem ("warning"), or did
  // not run ("not_checked"). Unknowns are never "verified".
  status: "verified" | "warning" | "not_checked";
  description: string;
  // Where the information came from, shown to the user:
  // "real check" | "you entered" | "bio you pasted" |
  // "X API \u2014 real profile data" | "not checked"
  source: string;
  points: number;
  weight?: number;
}

// One line of the score breakdown: how many points a signal cost
export interface ScoreDeduction {
  label: string;
  points: number; // negative number, e.g. -20
  detail: string;
}

// Profile scan result
export interface ProfileScan {
  id: string;
  profileUrl: string;
  platform: Platform;
  tier: SubscriptionTier;
  username: string;
  verificationScore: number;
  scoreBreakdown?: ScoreDeduction[];
  riskLevel: RiskLevel;
  dataPoints: DataPoint[];
  scannedAt: Date;
  imageAnalysis: {
    reverseImageMatches: number;
    possibleStockPhoto: boolean;
    possibleAiPhoto?: boolean;
    faceDetected: boolean;
  } | null;
  confidence?: "low" | "medium" | "high";
  checkedCount?: number;
  scoreCap?: number;
  insufficientData?: boolean;
  totalChecks?: number;
  // Only real figures: pulled from the platform API when available, or
  // entered by the user from the profile and labeled as such. Null =
  // not known, never invented.
  accountMetrics: {
    source: string;
    accountAge: string | null;
    accountAgeMonths: number | null;
    joinedDate: string | null;
    followerCount: number | null;
    followingCount: number | null;
    postCount: number | null;
    engagementRate: number | null;
  };
  redFlags: string[];
  greenFlags: string[];
}

// Insert schema for creating a new scan request
// Optional profile figures the user copies from the profile they are
// looking at. Accepts numbers or numeric strings from the form; empty
// means "not entered" and the check is labeled Not checked.
const optionalCount = z
  .union([z.number(), z.string()])
  .optional()
  .transform((v) => {
    if (v === undefined || v === "") return undefined;
    const n = typeof v === "number" ? v : Number(String(v).replace(/[,\s]/g, ""));
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : undefined;
  });

export const insertScanRequestSchema = z.object({
  profileUrl: z.string().min(1, "Please enter a username"),
  platform: z.enum(platforms),
  tier: z.enum(subscriptionTiers).default("basic"),
  displayName: z.string().max(200).optional(),
  bio: z.string().max(4000).optional(),
  followers: optionalCount,
  following: optionalCount,
  posts: optionalCount,
  joinedDate: z.string().max(40).optional(),
});

export type InsertScanRequest = z.infer<typeof insertScanRequestSchema>;

// User schema (keeping existing structure)
export interface User {
  id: string;
  username: string;
  password: string;
}

export interface InsertUser {
  username: string;
  password: string;
}
