import bcrypt from "bcryptjs";
import { eq, ne } from "drizzle-orm";
import { Router } from "express";
import { db, users } from "@workspace/db";
import { signToken } from "../lib/jwt.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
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
    const { name, email, phone, password, isMaster, inverterBrand } = req.body;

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

    const passwordHash = await bcrypt.hash(String(password), 10);
    await db.insert(users).values({
      id: generateId(),
      name: String(name),
      email: String(email).toLowerCase(),
      phone: String(phone),
      passwordHash,
      isAdmin: false,
      isMaster: masterFlag,
      inverterBrand: brand,
      status: "pending",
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
      res.status(403).json({ error: "Your account is awaiting admin approval. Please wait for confirmation." });
      return;
    }
    if (user.status === "rejected") {
      res.status(403).json({ error: "Your account request was not approved. Please contact K&S Solar Energy for assistance." });
      return;
    }

    const token = signToken({ userId: user.id, isAdmin: user.isAdmin, isTechnician: user.role === "technician" });
    res.json({ token, user: sanitizeUser(user) });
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
    res.json(sanitizeUser(user));
  } catch (err) {
    req.log.error({ err }, "Get me failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Update own profile (name, phone, city)
router.patch("/auth/me", requireAuth, async (req, res) => {
  try {
    const { name, phone, city } = req.body;
    if (!name || !phone) {
      res.status(400).json({ error: "Name and phone are required" });
      return;
    }

    const updates: { name: string; phone: string; city?: string | null } = {
      name: String(name).trim(),
      phone: String(phone).trim(),
    };
    if (city !== undefined) {
      updates.city = city === null ? null : String(city).trim() || null;
    }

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

// Forgot password — requires BOTH email AND registered phone to match
router.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email, phone } = req.body;
    if (!email || !phone) {
      res.status(400).json({ error: "Email and phone number are required" });
      return;
    }

    const [user] = await db.select().from(users)
      .where(eq(users.email, String(email).toLowerCase().trim()));

    // Always return the same generic error — don't reveal whether email exists
    if (!user || user.isAdmin) {
      res.status(400).json({ error: "Email and phone number do not match any account. Please check and try again." });
      return;
    }

    // Normalize phone: strip spaces, dashes, +92 prefix for flexible matching
    const normalize = (p: string) => p.replace(/[\s\-().]/g, "").replace(/^\+92/, "0").replace(/^92/, "0");
    const inputPhone = normalize(String(phone));
    const storedPhone = normalize(user.phone);

    if (inputPhone !== storedPhone) {
      req.log.warn({ userId: user.id }, "Forgot-password phone mismatch");
      res.status(400).json({ error: "Email and phone number do not match any account. Please check and try again." });
      return;
    }

    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let tempPassword = "";
    for (let i = 0; i < 8; i++) {
      tempPassword += chars[Math.floor(Math.random() * chars.length)];
    }

    const passwordHash = await bcrypt.hash(tempPassword, 10);
    await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));

    req.log.info({ userId: user.id }, "Password reset via forgot-password (email+phone verified)");
    res.json({ tempPassword, name: user.name });
  } catch (err) {
    req.log.error({ err }, "Forgot password failed");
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

    res.json(sanitizeAdminUser(updated));
  } catch (err) {
    req.log.error({ err }, "Update user status failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
