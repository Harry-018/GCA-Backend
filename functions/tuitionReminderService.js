import { sendTuitionReminder } from "../emails/emailService.js";
import * as comm from "../models/communicationModel.js";

export const DEFAULT_TIME_ZONE = "Asia/Manila";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const pad = (value) => String(value).padStart(2, "0");

export const getTodayInTimeZone = (
  date = new Date(),
  timeZone = process.env.TUITION_REMINDER_TIMEZONE || DEFAULT_TIME_ZONE,
) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
};

export const getSendDate = (due_month, due_day, days_before, year) => {
  const due = new Date(
    Date.UTC(Number(year), Number(due_month) - 1, Number(due_day)),
  );
  due.setUTCDate(due.getUTCDate() - Number(days_before));

  return `${due.getUTCFullYear()}-${pad(due.getUTCMonth() + 1)}-${pad(due.getUTCDate())}`;
};

export const isReminderDueToday = (reminder, today) => {
  const year = Number(today.slice(0, 4));

  // Check adjacent years so a reminder whose send date crosses New Year
  // (e.g. due Jan 5, 10 days before => Dec 26 previous year) still matches.
  return [year - 1, year, year + 1].some(
    (candidateYear) =>
      getSendDate(
        reminder.due_month,
        reminder.due_day,
        reminder.days_before,
        candidateYear,
      ) === today,
  );
};

const toDateOnly = (value) => {
  if (!value) return null;
  if (typeof value === "string") return value.slice(0, 10);
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
};

const formatDueDate = (reminder) =>
  `${MONTH_NAMES[Number(reminder.due_month) - 1] ?? ""} ${Number(reminder.due_day)}`;

const buildEmailContent = (reminder) => {
  const paymentOption = reminder.option_name ?? "your selected payment option";
  const dueDate = formatDueDate(reminder);

  return {
    subject: `Tuition Fee Reminder - ${paymentOption}`,
    body:
      `This is a friendly reminder that your tuition fee under the ${paymentOption} ` +
      `payment option is due on ${dueDate}. Please settle your payment on or before ` +
      `the due date to avoid any inconvenience.`,
  };
};

const uniqueRecipients = (recipients) =>
  Array.from(
    new Map(
      recipients
        .filter((r) => r.email)
        .map((r) => [r.email.toLowerCase().trim(), r]),
    ).values(),
  );

export const runDueTuitionReminders = async ({
  now = new Date(),
  date = null,
  reminderId = null,
  dryRun = false,
  timeZone = process.env.TUITION_REMINDER_TIMEZONE || DEFAULT_TIME_ZONE,
} = {}) => {
  const today = date || getTodayInTimeZone(now, timeZone);
  const reminders = await comm.getActiveTuitionRemindersForSending({
    reminder_id: reminderId,
  });

  const dueReminders = reminders.filter(
    (reminder) =>
      isReminderDueToday(reminder, today) &&
      toDateOnly(reminder.last_sent_on) !== today,
  );

  const results = [];

  for (const reminder of dueReminders) {
    const { subject, body } = buildEmailContent(reminder);
    const recipients = uniqueRecipients(
      await comm.getTuitionReminderRecipients(reminder.payment_option_id),
    );

    const base = {
      reminder_id: reminder.reminder_id,
      payment_option_id: reminder.payment_option_id,
      payment_option: reminder.option_name,
      due_date: formatDueDate(reminder),
      subject,
      recipient_count: recipients.length,
    };

    if (recipients.length === 0) {
      results.push({
        ...base,
        status: "skipped",
        reason: "No eligible recipients found for this payment option.",
      });
      continue;
    }

    if (dryRun) {
      results.push({
        ...base,
        status: "dry_run",
        recipients: recipients.map((r) => ({
          parent_info_id: r.parent_info_id,
          name: `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim(),
          email: r.email,
        })),
      });
      continue;
    }

    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      try {
        await sendTuitionReminder({
          email: recipient.email,
          parentName: `${recipient.first_name ?? ""} ${recipient.last_name ?? ""}`.trim(),
          templateSubject: subject,
          templateBody: body,
        });
        sent++;
      } catch (error) {
        failed++;
        console.error(
          `Failed to send tuition reminder to ${recipient.email}:`,
          error,
        );
      }
    }

    if (sent > 0) {
      await comm.markTuitionReminderSent(reminder.reminder_id, today);
    }

    results.push({
      ...base,
      sent,
      failed,
      status: sent > 0 ? "sent" : "failed",
    });
  }

  return {
    date: today,
    dry_run: dryRun,
    due_reminders: dueReminders.length,
    results,
    sent_total: results.reduce((n, r) => n + (r.sent ?? 0), 0),
    failed_total: results.reduce((n, r) => n + (r.failed ?? 0), 0),
    skipped_total: results.filter((r) => r.status === "skipped").length,
  };
};
