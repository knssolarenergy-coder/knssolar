import { Router } from "express";
import { alias } from "drizzle-orm/pg-core";
import { eq, desc } from "drizzle-orm";
import { db, users, referrals, settings } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

const referrerAlias = alias(users, "referrer");
const referredAlias = alias(users, "referred");

// GET /referral/my-stats — return my code, points, balance, referral count
router.get("/referral/my-stats", requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.auth!.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const settingsRows = await db.select().from(settings);
    const enabled = settingsRows.find((s) => s.key === "referral_enabled")?.value === "true";
    const moneyPerPoint = parseInt(settingsRows.find((s) => s.key === "referral_money_per_point")?.value ?? "100");

    const myReferrals = await db.select().from(referrals).where(eq(referrals.referrerId, user.id));

    res.json({
      enabled,
      code: user.referralCode ?? null,
      points: user.referralPoints,
      balance: user.referralPoints * moneyPerPoint,
      referralCount: myReferrals.length,
    });
  } catch (err) {
    req.log.error({ err }, "Get referral stats failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /admin/referrals — list all referrals with referrer + referred info
router.get("/admin/referrals", requireAuth, requireAdmin, async (req, res) => {
  try {
    const rows = await db
      .select({
        id: referrals.id,
        pointsAwarded: referrals.pointsAwarded,
        createdAt: referrals.createdAt,
        referrerId: referrals.referrerId,
        referredId: referrals.referredId,
        referrerName: referrerAlias.name,
        referrerEmail: referrerAlias.email,
        referredName: referredAlias.name,
        referredEmail: referredAlias.email,
      })
      .from(referrals)
      .innerJoin(referrerAlias, eq(referrals.referrerId, referrerAlias.id))
      .innerJoin(referredAlias, eq(referrals.referredId, referredAlias.id))
      .orderBy(desc(referrals.createdAt));

    res.json(rows);
  } catch (err) {
    req.log.error({ err }, "Get admin referrals failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
