import express from "express";
import mongoose from "mongoose";
import User from "../db/models/User-Model/user.model.js";
import Factory from "../db/models/factory-model/factory.model.js";
import AutoVehicleTripConfig from "../db/models/AutoVehicleTrip/autoVehicleTripConfig.model.js";
import {
  buildAutoVehicleTripPayload,
  sendAutoVehicleTripMail,
  ymdIST,
} from "../services/autoVehicleTripReport.js";
import { autoVehicleTripTemplate } from "../Templates/Emails/autoVehicleTripTemplate.js";

const router = express.Router();

const requireAdmin = async (req, res) => {
  const user =
    req.user ||
    (req.userId
      ? await User.findById(req.userId).select("role isSystemAdmin name email").lean()
      : null);
  if (!user || (user.role !== "admin" && !user.isSystemAdmin)) {
    res.status(403).json({ success: false, message: "Only admin can manage Auto Vehicle Trip" });
    return null;
  }
  return user;
};

const normalizeRecipients = (list = []) =>
  (Array.isArray(list) ? list : [])
    .map((r, idx) => ({
      email: String(r.email || "").trim().toLowerCase(),
      name: String(r.name || "").trim(),
      type: ["to", "cc", "bcc"].includes(r.type) ? r.type : "to",
      sortOrder: Number.isFinite(Number(r.sortOrder)) ? Number(r.sortOrder) : idx,
    }))
    .filter((r) => r.email);

const normalizePlants = (list = []) =>
  (Array.isArray(list) ? list : [])
    .map((p, idx) => ({
      factoryId: p.factoryId,
      sectionTitle: String(p.sectionTitle || "").trim(),
      sortOrder: Number.isFinite(Number(p.sortOrder)) ? Number(p.sortOrder) : idx,
    }))
    .filter((p) => p.factoryId && mongoose.Types.ObjectId.isValid(p.factoryId));

// GET /api/auto-vehicle-trip/configs
router.get("/auto-vehicle-trip/configs", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const configs = await AutoVehicleTripConfig.find()
      .populate("plants.factoryId", "name location")
      .sort({ updatedAt: -1 })
      .lean();
    return res.json({ success: true, configs });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/auto-vehicle-trip/configs
router.post("/auto-vehicle-trip/configs", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const name = String(req.body?.name || "").trim();
    if (!name) return res.status(400).json({ success: false, message: "Name required" });

    const plants = normalizePlants(req.body?.plants);
    const recipients = normalizeRecipients(req.body?.recipients);
    if (!plants.length) {
      return res.status(400).json({ success: false, message: "At least one plant required" });
    }
    if (!recipients.some((r) => r.type === "to")) {
      return res.status(400).json({ success: false, message: "At least one To recipient required" });
    }

    const created = await AutoVehicleTripConfig.create({
      name,
      enabled: req.body?.enabled !== false,
      greeting: req.body?.greeting || "Dear Sir,",
      introText:
        req.body?.introText ||
        "Please find attached the day and night shift trip data for the interunit vehicles dated {{date}}.",
      signOffName: req.body?.signOffName || admin.name || "",
      scheduleHour: Number(req.body?.scheduleHour ?? 9),
      scheduleMinute: Number(req.body?.scheduleMinute ?? 0),
      plants,
      recipients,
      createdBy: req.userId || null,
    });

    const populated = await AutoVehicleTripConfig.findById(created._id)
      .populate("plants.factoryId", "name location")
      .lean();

    return res.status(201).json({ success: true, config: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/auto-vehicle-trip/configs/:id
router.put("/auto-vehicle-trip/configs/:id", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid id" });
    }

    const existing = await AutoVehicleTripConfig.findById(id);
    if (!existing) return res.status(404).json({ success: false, message: "Config not found" });

    if (req.body.name !== undefined) existing.name = String(req.body.name).trim();
    if (req.body.enabled !== undefined) existing.enabled = !!req.body.enabled;
    if (req.body.greeting !== undefined) existing.greeting = String(req.body.greeting);
    if (req.body.introText !== undefined) existing.introText = String(req.body.introText);
    if (req.body.signOffName !== undefined) existing.signOffName = String(req.body.signOffName);
    if (req.body.scheduleHour !== undefined) existing.scheduleHour = Number(req.body.scheduleHour);
    if (req.body.scheduleMinute !== undefined) existing.scheduleMinute = Number(req.body.scheduleMinute);
    if (req.body.plants !== undefined) {
      const plants = normalizePlants(req.body.plants);
      if (!plants.length) {
        return res.status(400).json({ success: false, message: "At least one plant required" });
      }
      existing.plants = plants;
    }
    if (req.body.recipients !== undefined) {
      const recipients = normalizeRecipients(req.body.recipients);
      if (!recipients.some((r) => r.type === "to")) {
        return res.status(400).json({ success: false, message: "At least one To recipient required" });
      }
      existing.recipients = recipients;
    }

    await existing.save();
    const populated = await AutoVehicleTripConfig.findById(id)
      .populate("plants.factoryId", "name location")
      .lean();
    return res.json({ success: true, config: populated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/auto-vehicle-trip/configs/:id
router.delete("/auto-vehicle-trip/configs/:id", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid id" });
    }
    await AutoVehicleTripConfig.findByIdAndDelete(id);
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// GET preview HTML
router.get("/auto-vehicle-trip/configs/:id/preview", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { id } = req.params;
    const reportYmd = req.query.date || ymdIST(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const config = await AutoVehicleTripConfig.findById(id)
      .populate("plants.factoryId", "name location")
      .lean();
    if (!config) return res.status(404).json({ success: false, message: "Config not found" });

    const payload = await buildAutoVehicleTripPayload(config, reportYmd);
    const { subject, html } = autoVehicleTripTemplate(payload);
    return res.json({ success: true, subject, html, payload });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST send now (optional date=YYYY-MM-DD)
router.post("/auto-vehicle-trip/configs/:id/send", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const { id } = req.params;
    const reportYmd =
      req.body?.date || ymdIST(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const config = await AutoVehicleTripConfig.findById(id)
      .populate("plants.factoryId", "name location")
      .lean();
    if (!config) return res.status(404).json({ success: false, message: "Config not found" });

    const result = await sendAutoVehicleTripMail(config, { reportYmd });
    if (!result.success) {
      return res.status(400).json({ success: false, message: result.error || "Send failed", result });
    }
    return res.json({ success: true, result });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// factories helper for UI
router.get("/auto-vehicle-trip/factories", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const factories = await Factory.find({ isDeleted: { $ne: true }, status: { $ne: "inactive" } })
      .select("name location")
      .sort({ name: 1 })
      .lean();
    return res.json({
      success: true,
      factories: factories.map((f) => ({
        value: String(f._id),
        label: f.location ? `${f.name} (${f.location})` : f.name,
        name: f.name,
        location: f.location,
      })),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
