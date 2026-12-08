import cron from "node-cron";
import {
  DEFAULT_TIME_ZONE,
  runDueTuitionReminders,
} from "../functions/tuitionReminderService.js";

let isRunning = false;

export const startTuitionReminderScheduler = () => {
  if (process.env.TUITION_REMINDER_SCHEDULER === "false") {
    console.log("Tuition reminder scheduler is disabled.");
    return;
  }

  const schedule = process.env.TUITION_REMINDER_CRON || "0 8 * * *";
  const timeZone = process.env.TUITION_REMINDER_TIMEZONE || DEFAULT_TIME_ZONE;

  cron.schedule(
    schedule,
    async () => {
      if (isRunning) {
        console.log("Tuition reminder scheduler is already running.");
        return;
      }

      isRunning = true;
      try {
        const result = await runDueTuitionReminders({ timeZone });
        console.log("Automatic tuition reminder result:", result);
      } catch (error) {
        console.error("Automatic tuition reminder failed:", error);
      } finally {
        isRunning = false;
      }
    },
    { timezone: timeZone },
  );

  console.log(`Tuition reminder scheduler started: ${schedule} (${timeZone}).`);
};
