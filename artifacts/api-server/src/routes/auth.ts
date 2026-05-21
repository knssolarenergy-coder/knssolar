import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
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
    createdAt: user.createdAt,
  };
}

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
    const [user] = await db.insert(users).values({
      id: generateId(),
      name: String(name),
      email: String(email).toLowerCase(),
      phone: String(phone),
      passwordHash,
      isAdmin: false,
      isMaster: masterFlag,
      inverterBrand: brand,
    }).returning();

    const token = signToken({ userId: user.id, isAdmin: user.isAdmin });
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    req.log.error({ err }, "Register failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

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

    const token = signToken({ userId: user.id, isAdmin: user.isAdmin });
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    req.log.error({ err }, "Login failed");
    res.status(500).json({ error: "Internal server error" });
  }
});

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

export default router;
