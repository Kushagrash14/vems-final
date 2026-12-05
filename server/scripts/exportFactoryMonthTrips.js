/**
 * Export detailed trip Excel for a factory + month.
 *
 * Usage (on EC2, from /home/ubuntu/vems/server):
 *   DB_ENV=production node scripts/exportFactoryMonthTrips.js --factory PGEL --month 2026-11
 *   DB_ENV=production node scripts/exportFactoryMonthTrips.js --factory PGEL --month 2026-11 --location supa
 *
 * Output: ./exports/<factory>-<month>-trips.xlsx
 */
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import ExcelJS from "exceljs";
import mongoose from "mongoose";

import connectDB from "../db/config/db.config.js";
import Trip from "../db/models/Vehicle-Model/trip.model.js";
import Factory from "../db/models/factory-model/factory.model.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  return process.argv[i + 1] ?? fallback;
}

function parseMonth(monthStr) {
  const m = String(monthStr || "").trim();
  if (!/^\d{4}-\d{2}$/.test(m)) {
    throw new Error(`Invalid --month "${monthStr}". Use YYYY-MM, e.g. 2026-11`);
  }
  const [y, mo] = m.split("-").map(Number);
  // Local calendar month (IST business month)
  const start = new Date(y, mo - 1, 1, 0, 0, 0, 0);
  const end = new Date(y, mo, 1, 0, 0, 0, 0);
  return { start, end, label: m };
}

function fmtDate(d) {
  if (!d) return "";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "";
  const dd = String(x.getDate()).padStart(2, "0");
  const mm = String(x.getMonth() + 1).padStart(2, "0");
  const yyyy = x.getFullYear();
  const hh = String(x.getHours()).padStart(2, "0");
  const mi = String(x.getMinutes()).padStart(2, "0");
  return `${dd}-${mm}-${yyyy} ${hh}:${mi}`;
}

function firstCustomer(materials = []) {
  for (const m of materials) {
    const c = String(m?.customer || "").trim();
    if (c) return c;
  }
  return "";
}

function firstSupplier(materials = []) {
  for (const m of materials) {
    const s = String(m?.supplier || "").trim();
    if (s) return s;
  }
  return "";
}

function materialsLabel(materials = []) {
  const names = [...new Set(
    (materials || [])
      .map((m) => String(m?.name || m?.material || "").trim())
      .filter(Boolean)
  )];
  return names.join(", ");
}

async function main() {
  const factoryNeedle = arg("factory", "PGEL");
  const monthStr = arg("month", "2026-11");
  const locationNeedle = arg("location", null);
  const { start, end, label } = parseMonth(monthStr);

  if (!process.env.DB_ENV) process.env.DB_ENV = "production";
  await connectDB();

  const factoryQuery = {
    isDeleted: { $ne: true },
    name: { $regex: factoryNeedle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
  };
  if (locationNeedle) {
    factoryQuery.location = {
      $regex: locationNeedle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  }

  const factories = await Factory.find(factoryQuery).select("name location").lean();
  if (!factories.length) {
    throw new Error(`No factory matched name "${factoryNeedle}"${locationNeedle ? ` location "${locationNeedle}"` : ""}`);
  }

  console.log("Matched factories:");
  for (const f of factories) {
    console.log(`  - ${f.name} (${f.location || "—"})  ${f._id}`);
  }

  const factoryIds = factories.map((f) => f._id);
  const factoryNameById = Object.fromEntries(factories.map((f) => [String(f._id), f.name]));

  const trips = await Trip.find({
    tripState: { $ne: "CANCELLED" },
    $or: [
      { sourceFactoryId: { $in: factoryIds }, startedAt: { $gte: start, $lt: end } },
      {
        tripHistory: {
          $elemMatch: {
            factoryId: { $in: factoryIds },
            action: { $in: ["begin", "checkout", "dispatched"] },
            timestamp: { $gte: start, $lt: end },
          },
        },
      },
    ],
  })
    .populate("vehicleId", "vehicleNumber type transporterName typeOfVehicle")
    .populate("sourceFactoryId", "name location")
    .populate("destinationFactoryId", "name location")
    .populate("currentFactoryId", "name location")
    .populate("driverId", "name contactNumber phone")
    .lean();

  const rows = trips.map((t) => {
    const historyAtPlant = (t.tripHistory || []).filter(
      (h) =>
        h?.factoryId &&
        factoryIds.some((id) => String(id) === String(h.factoryId)) &&
        ["begin", "checkout", "dispatched"].includes(h.action) &&
        h.timestamp &&
        new Date(h.timestamp) >= start &&
        new Date(h.timestamp) < end
    );
    const beginAt = historyAtPlant.find((h) => h.action === "begin")?.timestamp || t.startedAt;
    const checkoutAt = historyAtPlant.find((h) => h.action === "checkout" || h.action === "dispatched")?.timestamp || null;
    const plantFromHistory = historyAtPlant[0]?.factoryId
      ? factoryNameById[String(historyAtPlant[0].factoryId)]
      : null;

    return {
      tripId: String(t._id),
      vehicleNumber: t.vehicleId?.vehicleNumber || "—",
      vehicleType: t.vehicleId?.typeOfVehicle || t.vehicleId?.type || "",
      ownership: t.vehicleId?.type || "",
      transporter: t.vehicleId?.transporterName || "",
      driver: t.driverId?.name || t.vehicleId?.driverName || "",
      driverPhone: t.driverId?.contactNumber || t.driverId?.phone || t.vehicleId?.driverContact || "",
      tripType: t.type || "",
      purpose: t.purpose || "",
      tripState: t.tripState || "",
      fromPlant:
        plantFromHistory ||
        t.sourceFactoryId?.name ||
        factories.map((f) => f.name).join(" / "),
      toPlant: t.destinationFactoryId?.name || t.externalDestination || "",
      customer: firstCustomer(t.materials) || t.externalDestination || "",
      supplier: firstSupplier(t.materials) || t.externalSource || "",
      materials: materialsLabel(t.materials),
      startedAt: fmtDate(t.startedAt),
      beginAtPlant: fmtDate(beginAt),
      checkoutAtPlant: fmtDate(checkoutAt),
      completedAt: fmtDate(t.completedAt),
      location: t.location || "",
      status: t.status || "",
      loadStatus: t.loadStatus || "",
    };
  });

  rows.sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));

  const uniqueVehicles = new Set(rows.map((r) => r.vehicleNumber).filter((v) => v && v !== "—"));
  const byType = {};
  const byCustomer = {};
  const byDestination = {};
  for (const r of rows) {
    byType[r.tripType || "unknown"] = (byType[r.tripType || "unknown"] || 0) + 1;
    const cust = r.customer || "Unknown";
    if (!byCustomer[cust]) byCustomer[cust] = { trips: 0, vehicles: new Set() };
    byCustomer[cust].trips += 1;
    byCustomer[cust].vehicles.add(r.vehicleNumber);
    const dest = r.toPlant || "Unknown";
    if (!byDestination[dest]) byDestination[dest] = { trips: 0, vehicles: new Set() };
    byDestination[dest].trips += 1;
    byDestination[dest].vehicles.add(r.vehicleNumber);
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "VEMS";
  wb.created = new Date();

  const summary = wb.addWorksheet("Summary");
  summary.columns = [
    { header: "Metric", key: "metric", width: 36 },
    { header: "Value", key: "value", width: 28 },
  ];
  summary.addRows([
    { metric: "Factory filter", value: factoryNeedle },
    { metric: "Location filter", value: locationNeedle || "all matched" },
    { metric: "Month", value: label },
    { metric: "Matched plants", value: factories.map((f) => f.name).join(", ") },
    { metric: "Total trips", value: rows.length },
    { metric: "Unique vehicles", value: uniqueVehicles.size },
  ]);
  summary.addRow({});
  summary.addRow({ metric: "By trip type", value: "" });
  for (const [k, v] of Object.entries(byType).sort((a, b) => b[1] - a[1])) {
    summary.addRow({ metric: `  ${k}`, value: v });
  }
  summary.addRow({});
  summary.addRow({ metric: "By customer (trips / unique vehicles)", value: "" });
  for (const [k, v] of Object.entries(byCustomer).sort((a, b) => b[1].trips - a[1].trips)) {
    summary.addRow({ metric: `  ${k}`, value: `${v.trips} / ${v.vehicles.size}` });
  }
  summary.addRow({});
  summary.addRow({ metric: "By destination (trips / unique vehicles)", value: "" });
  for (const [k, v] of Object.entries(byDestination).sort((a, b) => b[1].trips - a[1].trips)) {
    summary.addRow({ metric: `  ${k}`, value: `${v.trips} / ${v.vehicles.size}` });
  }

  const detail = wb.addWorksheet("Trip Detail");
  detail.columns = [
    { header: "S.No", key: "sno", width: 8 },
    { header: "Vehicle Number", key: "vehicleNumber", width: 16 },
    { header: "Vehicle Type", key: "vehicleType", width: 14 },
    { header: "Ownership", key: "ownership", width: 12 },
    { header: "Transporter", key: "transporter", width: 22 },
    { header: "Driver", key: "driver", width: 18 },
    { header: "Driver Phone", key: "driverPhone", width: 14 },
    { header: "Trip Type", key: "tripType", width: 18 },
    { header: "Purpose", key: "purpose", width: 12 },
    { header: "Trip State", key: "tripState", width: 12 },
    { header: "From Plant", key: "fromPlant", width: 18 },
    { header: "To Plant / Destination", key: "toPlant", width: 28 },
    { header: "Customer", key: "customer", width: 28 },
    { header: "Supplier", key: "supplier", width: 24 },
    { header: "Materials", key: "materials", width: 20 },
    { header: "Started At", key: "startedAt", width: 18 },
    { header: "Begin At Plant", key: "beginAtPlant", width: 18 },
    { header: "Checkout At Plant", key: "checkoutAtPlant", width: 18 },
    { header: "Completed At", key: "completedAt", width: 18 },
    { header: "Location", key: "location", width: 16 },
    { header: "Status", key: "status", width: 14 },
    { header: "Load Status", key: "loadStatus", width: 12 },
    { header: "Trip ID", key: "tripId", width: 26 },
  ];
  rows.forEach((r, i) => detail.addRow({ sno: i + 1, ...r }));
  detail.getRow(1).font = { bold: true };
  summary.getRow(1).font = { bold: true };

  const vehicles = wb.addWorksheet("Unique Vehicles");
  vehicles.columns = [
    { header: "S.No", key: "sno", width: 8 },
    { header: "Vehicle Number", key: "vehicleNumber", width: 16 },
    { header: "Trips in Month", key: "trips", width: 14 },
  ];
  const vehicleCounts = {};
  for (const r of rows) {
    if (!r.vehicleNumber || r.vehicleNumber === "—") continue;
    vehicleCounts[r.vehicleNumber] = (vehicleCounts[r.vehicleNumber] || 0) + 1;
  }
  Object.entries(vehicleCounts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .forEach(([vehicleNumber, trips], i) => {
      vehicles.addRow({ sno: i + 1, vehicleNumber, trips });
    });
  vehicles.getRow(1).font = { bold: true };

  const outDir = path.resolve(__dirname, "../exports");
  fs.mkdirSync(outDir, { recursive: true });
  const safeFactory = factoryNeedle.replace(/[^a-zA-Z0-9_-]+/g, "_");
  const safeLoc = locationNeedle ? `-${locationNeedle.replace(/[^a-zA-Z0-9_-]+/g, "_")}` : "";
  const outPath = path.join(outDir, `${safeFactory}${safeLoc}-${label}-trips.xlsx`);
  await wb.xlsx.writeFile(outPath);

  console.log("");
  console.log(`Total trips: ${rows.length}`);
  console.log(`Unique vehicles: ${uniqueVehicles.size}`);
  console.log(`Excel saved: ${outPath}`);

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
