import mongoose from "mongoose";
import Vehicle from "../db/models/Vehicle-Model/vehicle.model.js";
import Trip from "../db/models/Vehicle-Model/trip.model.js";
import Factory from "../db/models/factory-model/factory.model.js";
import AutoVehicleTripConfig from "../db/models/AutoVehicleTrip/autoVehicleTripConfig.model.js";
import { transporter } from "./transporter.js";
import { autoVehicleTripTemplate } from "../Templates/Emails/autoVehicleTripTemplate.js";

const APP_TZ = "Asia/Kolkata";

const ymdIST = (d = new Date()) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: APP_TZ });

const displayDateIST = (ymd) => {
  const [y, m, day] = String(ymd).split("-");
  if (!y || !m || !day) return ymd;
  return `${day}/${m}/${y}`;
};

const istDayBoundary = (ymd, endOfDay = false) => {
  const day = String(ymd).slice(0, 10);
  return new Date(`${day}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}+05:30`);
};

function sortRecipients(list = []) {
  return [...list].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || String(a.email).localeCompare(String(b.email)));
}

function groupRecipientEmails(recipients = []) {
  const sorted = sortRecipients(recipients);
  const to = [];
  const cc = [];
  const bcc = [];
  for (const r of sorted) {
    const email = String(r.email || "").trim().toLowerCase();
    if (!email) continue;
    if (r.type === "cc") cc.push(email);
    else if (r.type === "bcc") bcc.push(email);
    else to.push(email);
  }
  return { to, cc, bcc };
}

function dedupeVehicles(list = []) {
  const seen = new Set();
  const out = [];
  for (const v of list) {
    const key = String(v.vehicleNumber || "")
      .replace(/\s+/g, "")
      .toUpperCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

/**
 * Count non-cancelled trips for vehicles on one IST calendar day.
 * Uses Asia/Kolkata date string so timezone boundary bugs don't zero the count.
 */
async function countTripsByVehicleForDay(vehicleIds, reportYmd) {
  const tripCounts = new Map();
  if (!vehicleIds.length) return tripCounts;

  const fromDate = istDayBoundary(reportYmd, false);
  const toDate = istDayBoundary(reportYmd, true);
  const day = String(reportYmd).slice(0, 10);

  const agg = await Trip.aggregate([
    {
      $match: {
        vehicleId: { $in: vehicleIds },
        tripState: { $nin: ["CANCELLED"] },
      },
    },
    {
      $addFields: {
        effectiveAt: {
          $ifNull: ["$startedAt", { $ifNull: ["$createdAt", "$updatedAt"] }],
        },
      },
    },
    {
      $addFields: {
        tripDayIst: {
          $dateToString: {
            format: "%Y-%m-%d",
            date: "$effectiveAt",
            timezone: APP_TZ,
          },
        },
      },
    },
    {
      $match: {
        $or: [
          { tripDayIst: day },
          { effectiveAt: { $gte: fromDate, $lte: toDate } },
        ],
      },
    },
    { $group: { _id: "$vehicleId", trips: { $sum: 1 } } },
  ]);

  for (const row of agg) {
    tripCounts.set(String(row._id), row.trips);
  }
  return tripCounts;
}

/**
 * Build one plant section: owned internal vehicles + trip counts for IST day.
 * If no owned vehicles, fall back to internal vehicles that ran trips
 * from/to this plant on that day (so unassigned ownerFactoryId still shows).
 * Reason stays blank unless we invent nothing — no forced maintenance text.
 */
async function buildPlantSection(plant, reportYmd) {
  const factoryId = plant.factoryId?._id || plant.factoryId;
  if (!factoryId || !mongoose.Types.ObjectId.isValid(factoryId)) {
    return {
      title: plant.sectionTitle || "UNKNOWN PLANT",
      dateLabel: displayDateIST(reportYmd),
      rows: [],
      totalTrips: 0,
    };
  }

  const factory =
    plant.factoryId?.name
      ? plant.factoryId
      : await Factory.findById(factoryId).select("name location").lean();

  const title =
    String(plant.sectionTitle || "").trim() ||
    `INTERUNIT VEHICLES DETAILS (${factory?.name || factory?.location || "PLANT"})`;

  const fid = new mongoose.Types.ObjectId(factoryId);
  const day = String(reportYmd).slice(0, 10);
  const fromDate = istDayBoundary(reportYmd, false);
  const toDate = istDayBoundary(reportYmd, true);

  let vehicles = await Vehicle.find({
    ownerFactoryId: fid,
    type: "internal",
    isActive: { $ne: false },
  })
    .populate("driverId", "driverName")
    .select("vehicleNumber driverId driverName")
    .sort({ vehicleNumber: 1 })
    .lean();

  // Fallback: plant has no owned vehicles — still list internal vehicles that
  // actually moved from/to this plant on the report day.
  if (!vehicles.length) {
    const activeIds = await Trip.aggregate([
      {
        $match: {
          tripState: { $nin: ["CANCELLED"] },
          type: "internal_transfer",
          $or: [{ sourceFactoryId: fid }, { destinationFactoryId: fid }],
        },
      },
      {
        $addFields: {
          effectiveAt: {
            $ifNull: ["$startedAt", { $ifNull: ["$createdAt", "$updatedAt"] }],
          },
        },
      },
      {
        $addFields: {
          tripDayIst: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$effectiveAt",
              timezone: APP_TZ,
            },
          },
        },
      },
      {
        $match: {
          $or: [
            { tripDayIst: day },
            { effectiveAt: { $gte: fromDate, $lte: toDate } },
          ],
        },
      },
      { $group: { _id: "$vehicleId" } },
    ]);

    const ids = activeIds.map((r) => r._id).filter(Boolean);
    if (ids.length) {
      vehicles = await Vehicle.find({
        _id: { $in: ids },
        type: "internal",
        isActive: { $ne: false },
      })
        .populate("driverId", "driverName")
        .select("vehicleNumber driverId driverName")
        .sort({ vehicleNumber: 1 })
        .lean();
    }
  }

  vehicles = dedupeVehicles(vehicles);
  const vehicleIds = vehicles.map((v) => v._id);
  const tripCounts = await countTripsByVehicleForDay(vehicleIds, reportYmd);

  const rows = vehicles.map((v) => {
    const tripCount = tripCounts.get(String(v._id)) || 0;
    return {
      vehicleNumber: v.vehicleNumber,
      driverName: v.driverId?.driverName || v.driverName || "",
      tripCount,
      reason: "",
    };
  });

  const totalTrips = rows.reduce((s, r) => s + (Number(r.tripCount) || 0), 0);

  return {
    title,
    dateLabel: displayDateIST(reportYmd),
    rows,
    totalTrips,
  };
}

export async function buildAutoVehicleTripPayload(config, reportYmd = ymdIST()) {
  const plants = [...(config.plants || [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  );

  const sections = [];
  for (const plant of plants) {
    sections.push(await buildPlantSection(plant, reportYmd));
  }

  const dateLabel = displayDateIST(reportYmd);
  return {
    greeting: config.greeting || "Dear Sir,",
    introText:
      config.introText ||
      "Please find attached the day and night shift trip data for the interunit vehicles dated {{date}}.",
    dateLabel,
    sections,
    signOffName: config.signOffName || "",
    reportYmd,
  };
}

export async function sendAutoVehicleTripMail(config, { reportYmd, dryRun = false } = {}) {
  const ymd = reportYmd || ymdIST();
  const payload = await buildAutoVehicleTripPayload(config, ymd);
  const { subject, html } = autoVehicleTripTemplate(payload);
  const { to, cc, bcc } = groupRecipientEmails(config.recipients || []);

  if (!to.length) {
    return { success: false, error: "No To recipients configured", payload };
  }

  if (dryRun) {
    return { success: true, dryRun: true, subject, to, cc, bcc, payload };
  }

  const info = await transporter.sendMail({
    from: `"PG Group - VEMS Auto Trip" <${process.env.NODE_MAILER_USER}>`,
    to,
    ...(cc.length ? { cc } : {}),
    ...(bcc.length ? { bcc } : {}),
    subject,
    html,
    headers: {
      "X-VEMS-Generated": "true",
      "X-Alert-Type": "auto_vehicle_trip",
    },
  });

  await AutoVehicleTripConfig.findByIdAndUpdate(config._id, {
    $set: {
      lastSentAt: new Date(),
      lastSentForDate: ymd,
    },
  });

  return {
    success: true,
    messageId: info.messageId,
    subject,
    to,
    cc,
    bcc,
    payload,
  };
}

export async function runDueAutoVehicleTripMails() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: APP_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
  const todayYmd = ymdIST(now);

  const configs = await AutoVehicleTripConfig.find({ enabled: true })
    .populate("plants.factoryId", "name location")
    .lean();

  const results = [];
  for (const cfg of configs) {
    const sh = Number(cfg.scheduleHour ?? 9);
    const sm = Number(cfg.scheduleMinute ?? 0);
    // Fire in the scheduled minute window (cron every 1 min)
    if (hour !== sh || minute !== sm) continue;
    if (cfg.lastSentForDate === todayYmd) {
      results.push({ id: cfg._id, skipped: true, reason: "already_sent_today" });
      continue;
    }
    if (!(cfg.recipients || []).some((r) => r.type === "to" || !r.type)) {
      results.push({ id: cfg._id, skipped: true, reason: "no_to" });
      continue;
    }
    try {
      // Report for previous IST day by default (morning mail of yesterday)
      // If scheduled after noon, still use previous calendar day for "day+night" close
      const reportDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const reportYmd = ymdIST(reportDate);
      const sent = await sendAutoVehicleTripMail(cfg, { reportYmd });
      results.push({ id: cfg._id, ...sent });
    } catch (err) {
      results.push({ id: cfg._id, success: false, error: err.message });
    }
  }
  return results;
}

export { ymdIST, displayDateIST, groupRecipientEmails };
