import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { fileURLToPath } from "node:url";
import path from "node:path";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import { db, users, settings, runMigrations } from "@workspace/db";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);
if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function seedAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@kssolar.pk").toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? "Admin@KS2024";

  try {
    const existing = await db.select().from(users).where(eq(users.email, adminEmail));
    if (existing.length === 0) {
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      await db.insert(users).values({
        id: "admin-" + Date.now().toString(36),
        name: "K&S Admin",
        email: adminEmail,
        phone: "0300-0000000",
        passwordHash,
        isAdmin: true,
        isMaster: true,
        status: "approved",
      });
      logger.info({ email: adminEmail }, "Admin user created");
    } else {
      // Only ensure flags are correct — do NOT reset password so admin can change it
      await db.update(users)
        .set({ isAdmin: true, isMaster: true, status: "approved" })
        .where(eq(users.email, adminEmail));
      logger.info({ email: adminEmail }, "Admin user refreshed");
    }
  } catch (err) {
    logger.error({ err }, "Failed to seed admin user");
  }
}

async function seedSettings() {
  const defaults = [
    { key: "whatsapp_booking", value: "923001234567" },
    { key: "whatsapp_complaint", value: "923001234567" },
    { key: "whatsapp_installation", value: "923001234567" },
    { key: "whatsapp_support", value: "923001234567" },
    { key: "contact_phone", value: "" },
    { key: "contact_email", value: "" },
    { key: "contact_address", value: "" },
    { key: "contact_hours", value: "" },
    { key: "social_instagram", value: "" },
    { key: "social_facebook", value: "" },
    { key: "social_tiktok", value: "" },
    { key: "social_linkedin", value: "" },
    { key: "social_youtube", value: "" },
    { key: "social_website", value: "" },
    { key: "referral_enabled", value: "true" },
    { key: "referral_points_per_referral", value: "10" },
    { key: "referral_pkr_per_point", value: "1" },
  ];
  try {
    for (const row of defaults) {
      await db.insert(settings).values(row).onConflictDoNothing();
    }
    logger.info("Default settings seeded");
  } catch (err) {
    logger.error({ err }, "Failed to seed settings");
  }
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");

  try {
    const migrationsFolder = path.join(
      path.dirname(fileURLToPath(import.meta.url)),
      "drizzle"
    );
    await runMigrations(migrationsFolder);
    logger.info("Database migrations applied");
  } catch (migErr) {
    logger.error({ err: migErr }, "Failed to run migrations");
  }

  await seedAdmin();
  await seedSettings();
});
