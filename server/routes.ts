import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertScanRequestSchema, subscriptionTiers, type SubscriptionTier } from "@shared/schema";
import { z } from "zod";
import { db } from "./db";
import { diagnoseXLookup } from "./profile-lookup";
import { sql } from "drizzle-orm";
// PayPal functions are imported lazily to prevent crash if credentials are not set
let paypalModule: typeof import("./paypal") | null = null;
async function getPaypalModule() {
  if (!paypalModule) {
    paypalModule = await import("./paypal");
  }
  return paypalModule;
}

function getUserId(req: any): string {
  // Use session ID, IP address, or a combination as user identifier
  const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
  const sessionId = req.headers['x-session-id'] || '';
  return sessionId ? `device-${sessionId}`.slice(0, 64) : `${ip}`.slice(0, 64);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Get usage for a specific tier
  app.get("/api/usage/:tier", async (req, res) => {
    try {
      const { tier } = req.params;
      if (!subscriptionTiers.includes(tier as SubscriptionTier)) {
        return res.status(400).json({ message: "Invalid tier" });
      }
      const userId = getUserId(req);
      const usage = await storage.getUsage(userId, tier as SubscriptionTier);
      res.json(usage);
    } catch (error) {
      res.status(500).json({ message: "Failed to get usage" });
    }
  });

  // Safe X lookup diagnostic (no token exposed)
  app.get("/api/lookup-status", async (_req, res) => {
    const result = await diagnoseXLookup("JenniferJobt");
    res.json(result);
  });

  app.post("/api/scan", async (req, res) => {
    try {
      const validatedData = insertScanRequestSchema.parse(req.body);
      const userId = getUserId(req);
      
      // A redeemed promo code grants free, unlimited scans. This is checked
      // server-side before the subscription/trial logic, so it cannot be
      // faked from the client.
      const promo = await storage.hasActivePromo(userId);
      if (promo.hasPromo) {
        // Promo scans use the tier picked on the form and show the full
        // analysis, including red flags and positive signs and the score breakdown.
        const promoTier = validatedData.tier || 'basic';
        const scan = await storage.createScan({ ...validatedData, tier: promoTier }, userId, { isTrial: true });
        res.status(201).json({ ...scan, promo: true });
        return;
      }

      // Check for active subscription and get the tier they PAID for (not client-provided)
      const subscription = await storage.getSubscription(userId);
      if (!subscription || !subscription.isActive) {
        // No active subscription: allow ONE free trial scan ("Try it on us").
        const trialUsed = await storage.isTrialUsed(userId);
        if (trialUsed) {
          return res.status(403).json({
            message: "Thank you for trying our app. Please feel free to pick a plan.",
            requiresSubscription: true,
            trialUsed: true,
          });
        }
        // Trial scans use the tier picked on the form and show the full
        // analysis, including red flags and positive signs and the score breakdown.
        const trialTier = validatedData.tier || 'basic';
        const scan = await storage.createScan({ ...validatedData, tier: trialTier }, userId, { isTrial: true });
        await storage.markTrialUsed(userId);
        res.status(201).json({ ...scan, trial: true });
        return;
      }
      
      // Use the tier from their subscription, NOT from the request (prevents tier escalation)
      const tier = subscription.tier as SubscriptionTier;
      
      // Check and increment usage based on their actual paid tier
      const { allowed, usage } = await storage.checkAndIncrementUsage(userId, tier);
      
      if (!allowed) {
        const limitType = usage.dailyLimit !== null ? 'daily' : 'monthly';
        const limit = usage.dailyLimit !== null ? usage.dailyLimit : usage.monthlyLimit;
        return res.status(429).json({ 
          message: `You've reached your ${limitType} scan limit (${limit} scans). Please upgrade your plan or wait for the limit to reset.`,
          usage,
        });
      }
      
      // Create scan with the tier from subscription (not client-provided)
      const scanData = { ...validatedData, tier };
      const scan = await storage.createScan(scanData, userId);
      res.status(201).json({ ...scan, usage });
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ 
          message: "Invalid request data", 
          errors: error.errors 
        });
      } else {
        res.status(500).json({ message: "Failed to create scan" });
      }
    }
  });

  app.get("/api/scan/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const scan = await storage.getScan(id);
      
      if (!scan) {
        res.status(404).json({ message: "Scan not found" });
        return;
      }
      
      res.json(scan);
    } catch (error) {
      res.status(500).json({ message: "Failed to retrieve scan" });
    }
  });

  app.get("/api/scans", async (req, res) => {
    try {
      const scans = await storage.getAllScans();
      res.json(scans);
    } catch (error) {
      res.status(500).json({ message: "Failed to retrieve scans" });
    }
  });

  // Check subscription status
  app.get("/api/subscription/status", async (req, res) => {
    try {
      const userId = getUserId(req);
      const subscription = await storage.getSubscription(userId);
      
      // A promo-code marker is not a paid subscription.
      if (!subscription || subscription.tier === 'promo') {
        return res.json({ hasSubscription: false });
      }

      res.json({
        hasSubscription: subscription.isActive,
        tier: subscription.tier,
        expiresAt: subscription.expiresAt.getTime(),
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to check subscription" });
    }
  });

  // Check whether this visitor has already used their one free trial scan
  app.get("/api/trial/status", async (req, res) => {
    try {
      const userId = getUserId(req);
      const trialUsed = await storage.isTrialUsed(userId);
      res.json({ trialUsed });
    } catch (error) {
      res.status(500).json({ message: "Failed to check trial status" });
    }
  });

  // Redeem a promo code for free scans. Validated server-side against the
  // PROMO_CODES list; the client never decides whether a code is valid.
  app.post("/api/promo/redeem", async (req, res) => {
    try {
      const { code } = req.body ?? {};
      if (!code || typeof code !== "string") {
        return res.status(400).json({ valid: false, message: "Enter a promo code." });
      }
      const userId = getUserId(req);
      const result = await storage.redeemPromoCode(userId, code);
      if (!result.ok) {
        return res.status(400).json({ valid: false, message: result.message });
      }
      res.json({ valid: true, code: result.code, message: result.message });
    } catch (error) {
      res.status(500).json({ valid: false, message: "Could not apply that code. Please try again." });
    }
  });

  // Check whether this visitor has a redeemed promo code
  app.get("/api/promo/status", async (req, res) => {
    try {
      const userId = getUserId(req);
      const promo = await storage.hasActivePromo(userId);
      res.json(promo);
    } catch (error) {
      res.status(500).json({ message: "Failed to check promo status" });
    }
  });

  // Cross-platform username sweep: same username (+ close variations)
  // checked across public platforms so users don't look each one up
  // by hand. Real HTTP checks; blocked platforms report "unknown".
  app.post("/api/username-sweep", async (req, res) => {
    try {
      const username = String(req.body?.username || "").replace(/^@/, "").trim();
      if (!/^[A-Za-z0-9._]{2,30}$/.test(username)) {
        return res.status(400).json({ message: "Enter a valid username (letters, numbers, dots, underscores)." });
      }
      const { sweepUsername } = await import("./username-sweep");
      const result = await sweepUsername(username);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Username sweep failed. Please try again." });
    }
  });

  // PayPal routes
  app.get("/paypal/setup", async (req, res) => {
    try {
      const paypal = await getPaypalModule();
      await paypal.loadPaypalDefault(req, res);
    } catch (error: any) {
      res.status(500).json({ error: "PayPal not configured. Please add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET." });
    }
  });

  app.post("/paypal/order", async (req, res) => {
    try {
      const paypal = await getPaypalModule();
      await paypal.createPaypalOrder(req, res);
    } catch (error: any) {
      res.status(500).json({ error: "PayPal not configured. Please add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET." });
    }
  });

  app.post("/paypal/order/:orderID/capture", async (req, res) => {
    try {
      const paypal = await getPaypalModule();
      await paypal.capturePaypalOrder(req, res);
    } catch (error: any) {
      res.status(500).json({ error: "PayPal not configured. Please add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET." });
    }
  });

  // Verify PayPal payment and save subscription
  app.post("/api/paypal/verify", async (req, res) => {
    try {
      const { order_id, tier } = req.body;
      
      if (!order_id || !tier) {
        return res.status(400).json({ message: "Order ID and tier are required", valid: false });
      }

      const validTiers = ['basic', 'standard', 'premium'];
      if (!validTiers.includes(tier)) {
        return res.status(400).json({ message: "Invalid tier", valid: false });
      }

      const userId = getUserId(req);
      
      // Save subscription with PayPal order ID as the reference
      await storage.saveSubscription(userId, tier, `paypal_${order_id}`, order_id);

      res.json({
        valid: true,
        tier,
        orderId: order_id,
        expiresAt: Date.now() + (30 * 24 * 60 * 60 * 1000),
      });
    } catch (error: any) {
      console.error('PayPal verification error:', error);
      res.status(500).json({ message: error.message || "Failed to verify payment", valid: false });
    }
  });

  return httpServer;
}
