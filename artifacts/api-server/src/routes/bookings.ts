import { Router } from "express";
import { eq, sql } from "drizzle-orm";
import { db, bookings } from "@workspace/db";

const router = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

router.get("/bookings", async (req, res) => {
  try {
    const result = await db
      .select()
      .from(bookings)
      .orderBy(sql`${bookings.createdAt} DESC`);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get bookings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/bookings/stats/summary", async (req, res) => {
  try {
    const all = await db.select().from(bookings);
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const stats = {
      total: all.length,
      pending: all.filter((b) => b.status === "pending").length,
      confirmed: all.filter((b) => b.status === "confirmed").length,
      completed: all.filter((b) => b.status === "completed").length,
      thisMonth: all.filter((b) => new Date(b.createdAt) >= thisMonthStart).length,
    };
    res.json(stats);
  } catch (err) {
    req.log.error({ err }, "Failed to get booking stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/bookings/:id", async (req, res) => {
  try {
    const [booking] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, req.params.id));
    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }
    res.json(booking);
  } catch (err) {
    req.log.error({ err }, "Failed to get booking");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bookings", async (req, res) => {
  try {
    const {
      customerName,
      phone,
      address,
      city,
      panelCount,
      panelType,
      preferredDate,
      preferredTime,
      notes,
    } = req.body;

    if (
      !customerName ||
      !phone ||
      !address ||
      !city ||
      !panelCount ||
      !panelType ||
      !preferredDate ||
      !preferredTime
    ) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const [booking] = await db
      .insert(bookings)
      .values({
        id: generateId(),
        customerName: String(customerName),
        phone: String(phone),
        address: String(address),
        city: String(city),
        panelCount: Number(panelCount),
        panelType: String(panelType),
        preferredDate: String(preferredDate),
        preferredTime: String(preferredTime),
        notes: notes ? String(notes) : null,
        status: "pending",
      })
      .returning();

    res.status(201).json(booking);
  } catch (err) {
    req.log.error({ err }, "Failed to create booking");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
