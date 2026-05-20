import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import { db, users } from "@workspace/db";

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
      });
      logger.info({ email: adminEmail }, "Admin user created");
    } else if (!existing[0].isAdmin) {
      await db.update(users).set({ isAdmin: true }).where(eq(users.email, adminEmail));
      logger.info({ email: adminEmail }, "Admin flag set on existing user");
    }
  } catch (err) {
    logger.error({ err }, "Failed to seed admin user");
  }
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
  await seedAdmin();
});
