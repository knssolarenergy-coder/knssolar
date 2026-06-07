import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { eq, ne } from "drizzle-orm";
import { Router } from "express";
import { Resend } from "resend";
import { db, users, referrals, settings, passwordResetTokens } from "@workspace/db";
import { signToken } from "../lib/jwt.js";
import { requireAuth } from "../middleware/auth.js";

const resend = new Resend(process.env["RESEND_API_KEY"]);

const router = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

function generateReferralCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

async function ensureReferralCode(user: typeof users.$inferSelect): Promise<typeof users.$inferSelect> {
  if (user.referralCode) return user;
  let code: string;
  let collision = true;
  do {
    code = generateReferralCode();
    const [ex] = await db.select({ id: users.id }).from(users).where(eq(users.referralCode, code));
    collision = !!ex;
  } while (collision);
  const [updated] = await db.update(users).set({ referralCode: code }).where(eq(users.id, user.id)).returning();
  return updated;
}

function sanitizeUser(user: typeof users.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isAdmin: user.isAdmin,
    isMaster: user.isMaster,
    inverterBrand: user.inverterBrand ?? null,
    city: user.city ?? null,
    status: user.status,
    role: user.role,
    specialty: user.specialty ?? null,
    createdAt: user.createdAt,
    referralCode: user.referralCode ?? null,
    referralPoints: user.referralPoints ?? 0,
    bankName: user.bankName ?? null,
    bankAccountNumber: user.bankAccountNumber ?? null,
    bankAccountTitle: user.bankAccountTitle ?? null,
  };
}

function sanitizeAdminUser(user: typeof users.$inferSelect) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    isAdmin: user.isAdmin,
    isMaster: user.isMaster,
    inverterBrand: user.inverterBrand ?? null,
    status: user.status,
    role: user.role,
    specialty: user.specialty ?? null,
    createdAt: user.createdAt,
  };
}

// Register — creates a pending account, does NOT issue a token
router.post("/auth/register", async (req, res) => {
  try {
    const { name, email, phone, password, isMaster, inverterBrand, referralCode } = req.body;

    if (!name || !email || !phone || !password) {
      res.status(400).json({ error: "All fields are required" });
      return;
    }
    if (String(password).length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const existing = await db.select().from(users).where(eq(users.email, String(email).toLowerCase()));
    if (existing.length > 0) {
      res.status(400).json({ error: "Email already registered" });
      return;
    }

    const masterFlag = isMaster === true || isMaster === "true";
    const brand = masterFlag ? null : (inverterBrand ? String(inverterBrand) : null);

    // Generate unique referral code (retry if collision)
    let newReferralCode: string;
    let collision = true;
    do {
      newReferralCode = generateReferralCode();
      const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.referralCode, newReferralCode));
      collision = !!existing;
    } while (collision);

    const passwordHash = await bcrypt.hash(String(password), 10);
    const newId = generateId();
    // Store referral code used (points awarded on admin approval, not at registration)
    const usedReferralCode = referralCode && typeof referralCode === "string"
      ? referralCode.toUpperCase().trim()
      : null;

    await db.insert(users).values({
      id: newId,
      name: String(name),
      email: String(email).toLowerCase(),
      phone: String(phone),
      passwordHash,
      isAdmin: false,
      isMaster: masterFlag,
      inverterBrand: brand,
      status: "pending",
      referralCode: newReferralCode,
      referredByCode: usedReferralCode,
    });

    res.status(201).json({ message: "Account request submitted. Admin will review and approve your account.", pending: true });
  } catch (err) {
    req.log.error({ err }, "Register failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Login — blocked for pending/rejected accounts
router.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required" });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.email, String(email).toLowerCase()));
    if (!user) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    if (user.status === "pending") {
      res.status(403).json({ error: "pending", message: "Your account is awaiting admin approval. Please contact K&S Solar Energy to get approved." });
      return;
    }
    if (user.status === "rejected") {
      res.status(403).json({ error: "rejected", message: "Your account request was not approved. Please contact K&S Solar Energy for assistance." });
      return;
    }

    const finalUser = await ensureReferralCode(user);
    const token = signToken({ userId: finalUser.id, isAdmin: finalUser.isAdmin, isTechnician: finalUser.role === "technician" });
    res.json({ token, user: sanitizeUser(finalUser) });
  } catch (err) {
    req.log.error({ err }, "Login failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get own profile
router.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(users).where(eq(users.id, req.auth!.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const finalUser = await ensureReferralCode(user);
    res.json(sanitizeUser(finalUser));
  } catch (err) {
    req.log.error({ err }, "Get me failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update own profile (name, phone, city, bank account)
router.patch("/auth/me", requireAuth, async (req, res) => {
  try {
    const { name, phone, city, bankName, bankAccountNumber, bankAccountTitle, inverterBrand } = req.body;
    if (!name || !phone) {
      res.status(400).json({ error: "Name and phone are required" });
      return;
    }

    const updates: {
      name: string; phone: string; city?: string | null;
      bankName?: string | null; bankAccountNumber?: string | null; bankAccountTitle?: string | null;
      inverterBrand?: string | null;
    } = {
      name: String(name).trim(),
      phone: String(phone).trim(),
    };
    if (city !== undefined) {
      updates.city = city === null ? null : String(city).trim() || null;
    }
    if (bankName !== undefined) updates.bankName = bankName ? String(bankName).trim() : null;
    if (bankAccountNumber !== undefined) updates.bankAccountNumber = bankAccountNumber ? String(bankAccountNumber).trim() : null;
    if (bankAccountTitle !== undefined) updates.bankAccountTitle = bankAccountTitle ? String(bankAccountTitle).trim() : null;
    if (inverterBrand !== undefined) updates.inverterBrand = inverterBrand ? String(inverterBrand).trim() : null;

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, req.auth!.userId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(sanitizeUser(updated));
  } catch (err) {
    req.log.error({ err }, "Update profile failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Forgot password — sends secure reset link to user's email
router.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ error: "Email is required" });
      return;
    }

    const [user] = await db.select().from(users)
      .where(eq(users.email, String(email).toLowerCase().trim()));

    // Always respond with success to prevent email enumeration
    if (!user || user.isAdmin) {
      res.json({ message: "If this email is registered, a reset link has been sent." });
      return;
    }

    // Generate a cryptographically secure token
    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await db.insert(passwordResetTokens).values({
      id: Date.now().toString(36) + Math.random().toString(36).substring(2, 9),
      userId: user.id,
      token,
      expiresAt,
    });

    // Build reset URL from REPLIT_DOMAINS
    const domain = (process.env["REPLIT_DOMAINS"] ?? "").split(",")[0]?.trim();
    const resetUrl = domain
      ? `https://${domain}/(auth)/reset-password?token=${token}`
      : `http://localhost:3000/(auth)/reset-password?token=${token}`;

    await resend.emails.send({
      from: "K&S Solar Energy <onboarding@resend.dev>",
      to: user.email,
      subject: "Reset Your Password — K&S Solar Energy",
      html: `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:40px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#1E3A5F;padding:32px 40px;text-align:center;">
            <div style="font-size:28px;margin-bottom:8px;">☀️</div>
            <h1 style="color:#ffffff;margin:0;font-size:22px;font-weight:700;">K&amp;S Solar Energy</h1>
            <p style="color:#ffffffcc;margin:6px 0 0;font-size:13px;">Password Reset Request</p>
          </td>
        </tr>
        <tr>
          <td style="padding:36px 40px;">
            <p style="color:#1a1a2e;font-size:16px;margin:0 0 12px;">Hello <strong>${user.name}</strong>,</p>
            <p style="color:#555;font-size:14px;line-height:1.6;margin:0 0 28px;">
              We received a request to reset your password. Click the button below to set a new password. This link will expire in <strong>1 hour</strong>.
            </p>
            <div style="text-align:center;margin:0 0 28px;">
              <a href="${resetUrl}" style="display:inline-block;background:#1E3A5F;color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:16px;font-weight:700;">Reset Password</a>
            </div>
            <p style="color:#888;font-size:12px;line-height:1.6;margin:0 0 8px;">
              If the button doesn't work, copy and paste this link into your browser:
            </p>
            <p style="color:#1E3A5F;font-size:12px;word-break:break-all;margin:0 0 28px;">${resetUrl}</p>
            <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px;">
            <p style="color:#aaa;font-size:12px;margin:0;">
              If you didn't request this, please ignore this email — your password will remain unchanged.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;text-align:center;border-top:1px solid #eee;">
            <p style="color:#bbb;font-size:11px;margin:0;">© K&amp;S Solar Energy · Pakistan</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
    });

    req.log.info({ userId: user.id }, "Password reset email sent");
    res.json({ message: "If this email is registered, a reset link has been sent." });
  } catch (err) {
    req.log.error({ err }, "Forgot password failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Reset password using token from email link
router.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      res.status(400).json({ error: "Token and new password are required" });
      return;
    }
    if (String(newPassword).length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const [resetToken] = await db.select().from(passwordResetTokens)
      .where(eq(passwordResetTokens.token, String(token)));

    if (!resetToken) {
      res.status(400).json({ error: "Invalid or expired reset link. Please request a new one." });
      return;
    }
    if (resetToken.usedAt) {
      res.status(400).json({ error: "This reset link has already been used. Please request a new one." });
      return;
    }
    if (new Date() > resetToken.expiresAt) {
      res.status(400).json({ error: "This reset link has expired (valid for 1 hour). Please request a new one." });
      return;
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    const [updatedUser] = await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, resetToken.userId))
      .returning();
    await db.update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, resetToken.id));

    if (!updatedUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Issue JWT so the client can log in immediately after reset
    const jwtToken = signToken({
      userId: updatedUser.id,
      isAdmin: updatedUser.isAdmin,
      isTechnician: updatedUser.role === "technician",
    });

    req.log.info({ userId: resetToken.userId }, "Password reset via email token");
    res.json({ message: "Password reset successfully.", token: jwtToken, user: sanitizeUser(updatedUser) });
  } catch (err) {
    req.log.error({ err }, "Reset password failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Change own password
router.patch("/auth/me/password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      res.status(400).json({ error: "Current and new passwords are required" });
      return;
    }
    if (String(newPassword).length < 6) {
      res.status(400).json({ error: "New password must be at least 6 characters" });
      return;
    }

    const [user] = await db.select().from(users).where(eq(users.id, req.auth!.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!valid) {
      res.status(400).json({ error: "Current password is incorrect" });
      return;
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    await db.update(users).set({ passwordHash }).where(eq(users.id, req.auth!.userId));
    res.json({ message: "Password changed successfully" });
  } catch (err) {
    req.log.error({ err }, "Change password failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin: list all non-admin users
router.get("/admin/users", requireAuth, async (req, res) => {
  if (!req.auth?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  try {
    const allUsers = await db.select().from(users).where(ne(users.isAdmin, true));
    res.json(allUsers.map(sanitizeAdminUser));
  } catch (err) {
    req.log.error({ err }, "Get admin users failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin: reset user password
router.patch("/admin/users/:id/password", requireAuth, async (req, res) => {
  if (!req.auth?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || String(newPassword).length < 6) {
      res.status(400).json({ error: "New password must be at least 6 characters" });
      return;
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 10);
    const [updated] = await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, String(id)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({ message: "Password reset successfully" });
  } catch (err) {
    req.log.error({ err }, "Admin reset password failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Admin: update user status
router.patch("/admin/users/:id/status", requireAuth, async (req, res) => {
  if (!req.auth?.isAdmin) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["approved", "rejected", "pending"].includes(String(status))) {
      res.status(400).json({ error: "Invalid status value" });
      return;
    }

    const [updated] = await db
      .update(users)
      .set({ status: String(status) })
      .where(eq(users.id, String(id)))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Award referral points when a user is approved for the first time
    if (String(status) === "approved" && updated.referredByCode) {
      try {
        const settingsRows = await db.select().from(settings);
        const referralEnabled = settingsRows.find((s) => s.key === "referral_enabled")?.value === "true";
        if (referralEnabled) {
          // Check not already awarded (no duplicate referral record)
          const [existing] = await db
            .select({ id: referrals.id })
            .from(referrals)
            .where(eq(referrals.referredId, updated.id));

          if (!existing) {
            const [referrer] = await db
              .select()
              .from(users)
              .where(eq(users.referralCode, updated.referredByCode));

            if (referrer && referrer.id !== updated.id) {
              const pointsPerReferral = parseInt(
                settingsRows.find((s) => s.key === "referral_points_per_referral")?.value ?? "10"
              );
              await db
                .update(users)
                .set({ referralPoints: referrer.referralPoints + pointsPerReferral })
                .where(eq(users.id, referrer.id));
              await db.insert(referrals).values({
                id: generateId(),
                referrerId: referrer.id,
                referredId: updated.id,
                pointsAwarded: pointsPerReferral,
              });
              req.log.info(
                { referrerId: referrer.id, referredId: updated.id, points: pointsPerReferral },
                "Referral points awarded on approval"
              );
            }
          }
        }
      } catch (refErr) {
        req.log.warn({ refErr }, "Referral award on approval failed (non-fatal)");
      }
    }

    res.json(sanitizeAdminUser(updated));
  } catch (err) {
    req.log.error({ err }, "Update user status failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Save Expo push token for the authenticated user
router.post("/auth/push-token", requireAuth, async (req, res) => {
  try {
    const { pushToken } = req.body;
    if (!pushToken || typeof pushToken !== "string") {
      res.status(400).json({ error: "pushToken is required" });
      return;
    }
    await db.update(users).set({ pushToken: String(pushToken) }).where(eq(users.id, req.auth!.userId));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Save push token failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
