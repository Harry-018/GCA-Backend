import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import dotenv from "dotenv";
import helmet from "helmet";
import ev from "./routes/verificationRoutes.js";
import pe from "./routes/preEnrollmentRoutes.js";
import auth from "./routes/authRoutes.js";
import acad from "./routes/academicRoute.js";
import po from "./routes/paymentOptionRoute.js";
import os from "./routes/officialStudentRoutes.js";
import pm from "./routes/parentsRoutes.js";
import tc from "./routes/teacherRoutes.js";
import tr from "./routes/teacherRegistrationRoutes.js";
import ai from "./routes/accountInvitationRoutes.js";
import secm from "./routes/sectionRoute.js";
import schedm from "./routes/schedulesRoutes.js";
import uar from "./routes/userAccountsRoutes.js";
import set from "./routes/settingsRoutes.js";
import com from "./routes/communicationRoutes.js";
import hm from "./routes/homepageRoutes.js";
import trr from "./routes/transportationRoutes.js";
import tuir from "./routes/tuitionRoutes.js";
import dash from "./routes/dashboardRoutes.js";
import logs from "./routes/activityLogsRoute.js";
import inq from "./routes/guestInquiryRoute.js";
import fp from "./routes/forgotPasswordRoute.js";
import faq from "./routes/faqRoutes.js";
import { startTuitionReminderScheduler } from "./middleware/tuitionReminderScheduler.js";
import { createCsrfProtection } from "./middleware/csrfProtection.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

dotenv.config();

startTuitionReminderScheduler();

console.log("Starting server...");

const app = express();

// Standard security headers (CSP, HSTS, X-Frame-Options, nosniff,
// Referrer-Policy, etc.). The API returns JSON, so the default CSP does not
// affect application behaviour; it is a second line of defense.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

// The API runs behind a reverse proxy in production. Trust exactly one hop so
// req.ip and req.protocol reflect the real client/protocol.
app.set("trust proxy", 1);

const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Requests without an Origin header (curl, server-to-server) are allowed.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);

app.use(createCsrfProtection(allowedOrigins));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());

app.use("/api/auth", auth);
app.use("/api/preEnrollment", pe);
app.use("/api/email-verification", ev);
app.use("/api/academics", acad);
app.use("/api/payments", po);
app.use("/api/official-students", os);
app.use("/api/parents", pm);
app.use("/api/teachers", tc);
app.use("/api/teacher-registration", tr);
app.use("/api/account-invitations", ai);
app.use("/api/sections", secm);
app.use("/api/schedules", schedm);
app.use("/api/user-accounts", uar);
app.use("/api/communications", com);
app.use("/api/settings", set);
app.use("/api/homepage", hm);
app.use("/api/transportation", trr);
app.use("/api/tuition", tuir);
app.use("/api/dashboard", dash);
app.use("/api/activity-logs", logs);
app.use("/api/inquire", inq);
app.use("/api/forgot-password", fp);
app.use("/api/faqs", faq);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
