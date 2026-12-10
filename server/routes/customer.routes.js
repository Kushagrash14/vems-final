import express from "express";
import Customer from "../db/models/Customer-Model/customer.model.js";
import User from "../db/models/User-Model/user.model.js";

const router = express.Router();

const requireAdmin = async (req, res) => {
  const user = req.user || (req.userId ? await User.findById(req.userId).select("role isSystemAdmin").lean() : null);
  if (!user || (user.role !== "admin" && !user.isSystemAdmin)) {
    res.status(403).json({ success: false, message: "Only admin can manage customers" });
    return null;
  }
  return user;
};

// GET /api/customers — list all custom customers/suppliers for dropdowns
router.get("/customers", async (req, res) => {
  try {
    const filter = {};
    if (req.query.type === "customer" || req.query.type === "supplier") {
      filter.type = req.query.type;
    }
    const customers = await Customer.find(filter).sort({ name: 1 }).lean();
    return res.status(200).json({ success: true, customers });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/customers — admin adds a new customer/supplier
router.post("/customers", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const rawName = String(req.body?.name || "").trim().replace(/\s+/g, " ");
    const type = req.body?.type === "supplier" ? "supplier" : "customer";
    if (!rawName) {
      return res.status(400).json({ success: false, message: "Customer name is required" });
    }

    const escaped = rawName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existing = await Customer.findOne({
      name: { $regex: new RegExp(`^${escaped}$`, "i") },
      type,
    }).lean();
    if (existing) {
      return res.status(409).json({ success: false, message: `"${rawName}" already exists` });
    }

    const created = await Customer.create({
      name: rawName,
      type,
      createdBy: req.userId || null,
    });
    return res.status(201).json({ success: true, customer: created });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/customers/:id — admin deletes a customer/supplier
router.delete("/customers/:id", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const deleted = await Customer.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Customer not found" });
    }
    return res.status(200).json({ success: true, message: "Deleted" });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

export default router;
