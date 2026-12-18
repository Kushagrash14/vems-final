import cron from "node-cron";
import { runDueAutoVehicleTripMails } from "../autoVehicleTripReport.js";

export function startAutoVehicleTripCron() {
  // Every minute — configs fire only on their IST scheduleHour:scheduleMinute
  cron.schedule("* * * * *", async () => {
    try {
      const results = await runDueAutoVehicleTripMails();
      if (results.length && process.env.NODE_ENV === "development") {
        console.log("[AutoVehicleTripCron]", results);
      }
    } catch (err) {
      console.error("[AutoVehicleTripCron] error:", err.message);
    }
  });
  console.log("Auto Vehicle Trip cron started (every minute, IST schedule match)");
}
