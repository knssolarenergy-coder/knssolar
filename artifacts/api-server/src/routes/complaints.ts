import { eq, sql } from "drizzle-orm";
import { Router } from "express";
import { db, complaints } from "@workspace/db";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

router.get("/complaints", requireAuth, async (req, res) => {
  try {
    const result = req.auth!.isAdmin
      ? await db.select().from(complaints).orderBy(sql`${complaints.createdAt} DESC`)
      : await db.select().from(complaints)
          .where(eq(complaints.userId, req.auth!.userId))
          .orderBy(sql`${complaints.createdAt} DESC`);
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get complaints");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/complaints", requireAuth, async (req, res) => {
  try {
    const { subject, customerName, phone, address, message, bookingId } = req.body;
    if (!subject || !customerName || !phone || !address || !message) {
      res.status(400).json({ error: "Subject, name, phone, address and message are required" });
      return;
    }

    const VALID_SUBJECTS = ["Hybrid System", "OnGrid System", "Off-Grid System", "Tubewell System"];
    if (!VALID_SUBJECTS.includes(String(subject))) {
      res.status(400).json({ error: "Invalid system type" });
      return;
    }

    const [complaint] = await db.insert(complaints).values({
      id: generateId(),
      userId: req.auth!.userId,
      bookingId: bookingId ? String(bookingId) : null,
      subject: String(subject),
      customerName: String(customerName),
      phone: String(phone),
      address: String(address),
      message: String(message),
      status: "open",
    }).returning();

    res.status(201).json(complaint);
  } catch (err) {
    req.log.error({ err }, "Failed to create complaint");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/complaints/guest", async (req, res) => {
  try {
    const { subject, customerName, phone, address, message } = req.body;
    if (!subject || !customerName || !phone || !address || !message) {
      res.status(400).json({ error: "Subject, name, phone, address and message are required" });
      return;
    }

    const VALID_SUBJECTS = ["Hybrid System", "OnGrid System", "Off-Grid System", "Tubewell System"];
    if (!VALID_SUBJECTS.includes(String(subject))) {
      res.status(400).json({ error: "Invalid system type" });
      return;
    }

    const [complaint] = await db.insert(complaints).values({
      id: generateId(),
      userId: null,
      subject: String(subject),
      customerName: String(customerName),
      phone: String(phone),
      address: String(address),
      message: String(message),
      status: "open",
    }).returning();

    res.status(201).json(complaint);
  } catch (err) {
    req.log.error({ err }, "Failed to create guest complaint");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/complaints/:id/status", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["open", "in_review", "resolved", "closed"];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({ error: "Invalid status" });
      return;
    }

    const [complaint] = await db.update(complaints)
      .set({ status: String(status) })
      .where(eq(complaints.id, String(req.params.id)))
      .returning();

    if (!complaint) {
      res.status(404).json({ error: "Complaint not found" });
      return;
    }
    res.json(complaint);
  } catch (err) {
    req.log.error({ err }, "Failed to update complaint status");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
