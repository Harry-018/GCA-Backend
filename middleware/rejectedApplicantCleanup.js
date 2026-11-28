import cron from "node-cron";

import { cleanupRejectedApplicants } from "../functions/AutoDeleteRejected.js";

let isRunning = false;

export const startRejectedApplicantCleanup = () => {
  cron.schedule(
    "0 0 * * *",
    async () => {
      if (isRunning) {
        console.log("Rejected applicant cleanup is already running.");
        return;
      }

      isRunning = true;

      try {
        console.log("Starting rejected applicant cleanup...");

        const result = await cleanupRejectedApplicants();

        console.log("Rejected applicant cleanup result:", result);
      } catch (error) {
        console.error("Rejected applicant cleanup failed:", error);
      } finally {
        isRunning = false;
      }
    },
    {
      timezone: "Asia/Manila",
    },
  );

  console.log("Rejected applicant cleanup scheduled: Daily at 12:00 AM.");
};
