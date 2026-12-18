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
    description: "Essential verification for casual users",
    features: [
      "Profile photo analysis",
      "Account age check",
      "Basic follower ratio",
      "3 scans per day",
    ],
    dataPointsIncluded: ["Profile Photo", "Photo Authenticity", "Account Age", "Follower Ratio", "Username Pattern"],
  },
  standard: {
    name: "Pro",
    price: 4.99,
    priceLabel: "$4.99/month",
    description: "Comprehensive analysis for regular users",
    features: [
      "Everything in Basic",
      "Posting activity analysis",
      "Engagement rate check",
      "Image reverse search",
      "Red & green flags",
      "100 scans per month",
    ],
    dataPointsIncluded: ["Profile Photo", "Photo Authenticity", "Reverse Image Search", "Account Age", "Follower Ratio", "Posting Activity", "Engagement Rate", "Profile Completeness", "Username Pattern", "Recent Activity"],
  },
  premium: {
    name: "Premium",
    price: 7.99,
    priceLabel: "$7.99/month",
    description: "Full protection for power users",
    features: [
      "Everything in Pro",
      "Deep image analysis",
      "Stock photo detection",
      "Face detection",
      "Detailed risk assessment",
      "Priority support",
      "200 scans per month",
      "Bulk Follower Scan (Coming Soon)",
    ],
    dataPointsIncluded: ["Profile Photo", "Photo Authenticity", "Reverse Image Search", "Account Age", "Follower Ratio", "Posting Activity", "Engagement Rate", "Profile Completeness", "Bio Analysis", "Link Verification", "Username Pattern", "Recent Activity", "Follower Quality"],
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
  status: "verified" | "suspicious" | "unverified" | "unknown";
  description: string;
  weight: number;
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
  accountMetrics: {
    accountAge: string;
    followerCount: number;
    followingCount: number;
    postCount: number;
    engagementRate: number;
  };
  redFlags: string[];
  greenFlags: string[];
}

// Insert schema for creating a new scan request
export const insertScanRequestSchema = z.object({
  profileUrl: z.string().min(1, "Please enter a username"),
  platform: z.enum(platforms),
  tier: z.enum(subscriptionTiers).default("basic"),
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
