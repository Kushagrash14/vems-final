import mongoose from "mongoose";

const recipientSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true },
    name: { type: String, trim: true, default: "" },
    // to = primary, cc = copy, bcc = blind
    type: { type: String, enum: ["to", "cc", "bcc"], default: "to" },
    // lower = earlier in To / Cc / Bcc order
    sortOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

const plantSchema = new mongoose.Schema(
  {
    factoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Factory",
      required: true,
    },
    // Table header label in mail, e.g. "INTERUNIT VEHICLES DETAILS (PGTL)"
    sectionTitle: { type: String, trim: true, default: "" },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

const autoVehicleTripConfigSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    enabled: { type: Boolean, default: true, index: true },
    greeting: {
      type: String,
      default: "Dear Sir,",
    },
    introText: {
      type: String,
      default:
        "Please find attached the day and night shift trip data for the interunit vehicles dated {{date}}.",
    },
    signOffName: { type: String, default: "" },
    // IST schedule (Asia/Kolkata)
    scheduleHour: { type: Number, default: 9, min: 0, max: 23 },
    scheduleMinute: { type: Number, default: 0, min: 0, max: 59 },
    plants: { type: [plantSchema], default: [] },
    recipients: { type: [recipientSchema], default: [] },
    lastSentAt: { type: Date, default: null },
    lastSentForDate: { type: String, default: "" }, // YYYY-MM-DD IST
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

export default mongoose.model("AutoVehicleTripConfig", autoVehicleTripConfigSchema);
