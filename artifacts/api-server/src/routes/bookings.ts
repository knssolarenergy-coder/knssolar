import { eq, sql } from "drizzle-orm";
import { Router } from "express";
import { db, bookings, users } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { notifyUser, bookingEmailHtml } from "../lib/notifications.js";

const router = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

router.get("/bookings/stats/summary", requireAuth, async (req, res) => {
  try {
    const all = req.auth!.isAdmin
      ? await db.select().from(bookings).orderBy(sql`${bookings.createdAt} DESC`)
      : req.auth!.isTechnician
        ? await db.select().from(bookings).where(eq(bookings.technicianId, req.auth!.userId))
        : await db.select().from(bookings).where(eq(bookings.userId, req.auth!.userId));

    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    res.json({
      total: all.length,
      pending: all.filter((b) => b.status === "pending").length,
      confirmed: all.filter((b) => b.status === "confirmed").length,
      completed: all.filter((b) => b.status === "completed").length,
      thisMonth: all.filter((b) => new Date(b.createdAt) >= thisMonthStart).length,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get booking stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/bookings", requireAuth, async (req, res) => {
  try {
    const result = req.auth!.isAdmin
      ? await db.select().from(bookings).orderBy(sql`${bookings.createdAt} DESC`)
      : req.auth!.isTechnician
        ? await db.select().from(bookings)
            .where(eq(bookings.technicianId, req.auth!.userId))
            .orderBy(sql`${bookings.createdAt} DESC`)
        : await db.select().from(bookings)
            .where(eq(bookings.userId, req.auth!.userId))
            .orderBy(sql`${bookings.createdAt} DESC`);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get bookings");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/bookings/:id", requireAuth, async (req, res) => {
  try {
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, String(req.params.id)));
    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }
    if (!req.auth!.isAdmin && booking.userId !== req.auth!.userId && booking.technicianId !== req.auth!.userId) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    res.json(booking);
  } catch (err) {
    req.log.error({ err }, "Failed to get booking");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bookings/guest", async (req, res) => {
  try {
    const { customerName, phone, address, city, panelCount, panelType, preferredDate, preferredTime, notes } = req.body;
    if (!customerName || !phone || !address || !city || !panelCount || !panelType || !preferredDate || !preferredTime) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }
    const [booking] = await db.insert(bookings).values({
      id: generateId(),
      userId: null,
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
    }).returning();
    res.status(201).json(booking);
  } catch (err) {
    req.log.error({ err }, "Failed to create guest booking");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/bookings", requireAuth, async (req, res) => {
  try {
    const { customerName, phone, address, city, panelCount, panelType, preferredDate, preferredTime, notes } = req.body;

    if (!customerName || !phone || !address || !city || !panelCount || !panelType || !preferredDate || !preferredTime) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const [booking] = await db.insert(bookings).values({
      id: generateId(),
      userId: req.auth!.userId,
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
    }).returning();

    res.status(201).json(booking);

    // Non-blocking: send confirmation email + push notification
    notifyUser(req.auth!.userId, {
      emailSubject: "Booking Received – K&S Solar Energy",
      emailHtml: bookingEmailHtml(booking.customerName, "pending", {
        date: booking.preferredDate,
        time: booking.preferredTime,
        panels: `${booking.panelCount} (${booking.panelType})`,
        address: `${booking.address}, ${booking.city}`,
      }),
      pushTitle: "Booking Received ✓",
      pushBody: `Your panel washing booking for ${booking.preferredDate} has been received.`,
      pushData: { type: "booking", id: booking.id },
    }).catch((err) => req.log.warn({ err }, "Booking notification failed"));
  } catch (err) {
    req.log.error({ err }, "Failed to create booking");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/bookings/:id/status", requireAuth, async (req, res) => {
  try {
    const { status } = req.body;
    const isTech = req.auth!.isTechnician;

    // Admins can set any status; technicians can only set in_progress or completed on their assigned bookings
    const allowedAdmin = ["pending", "confirmed", "in_progress", "completed", "cancelled"];
    const allowedTech = ["in_progress", "completed"];

    if (req.auth!.isAdmin) {
      if (!status || !allowedAdmin.includes(status)) {
        res.status(400).json({ error: "Invalid status" });
        return;
      }
    } else if (isTech) {
      if (!status || !allowedTech.includes(status)) {
        res.status(400).json({ error: "Technicians can only set bookings to in_progress or completed" });
        return;
      }
      // Verify technician owns this booking assignment
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, String(req.params.id)));
      if (!booking || booking.technicianId !== req.auth!.userId) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    } else {
      res.status(403).json({ error: "Forbidden — admin only" });
      return;
    }

    const [booking] = await db.update(bookings)
      .set({ status: String(status) })
      .where(eq(bookings.id, String(req.params.id)))
      .returning();

    if (!booking) {
      res.status(404).json({ error: "Booking not found" });
      return;
    }
    res.json(booking);

    // Non-blocking: notify customer of status change
    if (booking.userId) {
      notifyUser(booking.userId, {
        emailSubject: "Booking Update – K&S Solar Energy",
        emailHtml: bookingEmailHtml(booking.customerName, booking.status),
        pushTitle: `Booking ${booking.status === "confirmed" ? "Confirmed ✓" : booking.status === "completed" ? "Completed ✓" : "Updated"}`,
        pushBody: `Your panel washing booking status: ${booking.status}.`,
        pushData: { type: "booking", id: booking.id, status: booking.status },
      }).catch((err) => req.log.warn({ err }, "Booking status notification failed"));
    }
  } catch (err) {
    req.log.error({ err }, "Failed to update booking status");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
