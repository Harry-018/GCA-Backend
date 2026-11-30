import React from "react";
import { BrevoClient } from "@getbrevo/brevo";
import { render } from "@react-email/render";
import ApplicationApprovalEmail from "./ApplicationApproval.js";
import TuitionReminderEmail from "./tuitionReminder.js";
import SimpleEmail from "./simpleEmail.js";
import {
  getEmailOfApprovedApplicant,
  getUserAccountEmail,
} from "../models/emailVerificationModel.js";

const brevo = new BrevoClient({
  apiKey: process.env.BREVO_API_KEY,
});

const sender = {
  name: "Grace Christian Academy",
  email: process.env.BREVO_SENDER_EMAIL,
};

const renderSimpleEmail = (props) =>
  render(React.createElement(SimpleEmail, props));

export const sendApplicationApproval = async ({
  application_id,
  application_no,
  applicant_name,
  sub_date,
  from_time,
  to_time,
}) => {
  const verification = await getEmailOfApprovedApplicant(application_id);

  if (!verification) {
    throw new Error("Verified email not found for this applicant.");
  }

  const html = await render(
    React.createElement(ApplicationApprovalEmail, {
      applicationNo: application_no,
      applicantName: applicant_name,
      subDate: sub_date,
      fromTime: from_time,
      toTime: to_time,
    }),
  );

  await brevo.transactionalEmails.sendTransacEmail({
    subject: "Application Approved - Grace Christian Academy",
    htmlContent: html,
    sender,
    to: [{ email: verification.email }],
  });
};

export const sendTeacherRegistrationEmail = async ({ email, token }) => {
  const registrationUrl = `${process.env.FRONTEND_URL}/teacher-registration?token=${token}`;

  const html = await renderSimpleEmail({
    preview: "You have been invited to register as a teacher.",
    title: "Teacher Registration",
    greeting: "Hello,",
    paragraphs: [
      "You have been invited to register as a teacher at Grace Christian Academy.",
      "Please use the button below to complete your teacher information.",
      "This registration link will expire in 24 hours and can only be used once.",
      "If you did not expect this invitation, you may safely ignore this email.",
    ],
    actionUrl: registrationUrl,
    actionLabel: "Complete Registration",
  });

  await brevo.transactionalEmails.sendTransacEmail({
    subject: "Teacher Registration - Grace Christian Academy",
    htmlContent: html,
    sender,
    to: [{ email }],
  });
};

export const sendAccountActivationEmail = async ({ email, token }) => {
  const activationUrl = `${process.env.FRONTEND_URL}/account-activation?token=${token}`;

  const html = await renderSimpleEmail({
    preview: "Activate your Grace Christian Academy account.",
    title: "Activate Your Account",
    greeting: "Hello,",
    paragraphs: [
      "Your Grace Christian Academy account has been created. Use the button below to activate your account and set your password.",
      "This activation link will expire in 24 hours.",
      "If you did not expect this email, you may safely ignore it.",
    ],
    actionUrl: activationUrl,
    actionLabel: "Activate Account",
  });

  await brevo.transactionalEmails.sendTransacEmail({
    subject: "Activate Your Grace Christian Academy Account",
    htmlContent: html,
    sender,
    to: [{ email }],
  });
};

export const sendTuitionReminder = async ({
  email,
  parentName,
  templateSubject,
  templateBody,
}) => {
  if (!email) {
    throw new Error("Recipient email is required.");
  }

  const html = await render(
    React.createElement(TuitionReminderEmail, {
      parentName,
      templateSubject,
      templateBody,
    }),
  );

  await brevo.transactionalEmails.sendTransacEmail({
    subject: templateSubject,
    htmlContent: html,
    sender,
    to: [{ email }],
  });
};

export const sendAccountDisabledEmail = async ({ user_id, reason }) => {
  const account = await getUserAccountEmail(user_id);

  if (!account?.email) {
    throw new Error("Account email not found.");
  }

  if (!reason?.trim()) {
    throw new Error("Disable reason is required.");
  }

  const html = await renderSimpleEmail({
    preview: "Your Grace Christian Academy account has been disabled.",
    title: "Account Disabled",
    greeting: "Hello,",
    paragraphs: [
      "Your Grace Christian Academy account has been disabled.",
      "If you believe this action was made in error or have questions regarding your account, please contact the school administration.",
    ],
    detailsTitle: "Disable Reason",
    details: [{ label: "Reason", value: reason }],
  });

  await brevo.transactionalEmails.sendTransacEmail({
    subject: "Account Disabled - Grace Christian Academy",
    htmlContent: html,
    sender,
    to: [{ email: account.email }],
  });
};

export const sendInquiryReplyEmail = async ({
  name,
  email,
  question,
  answer,
}) => {
  if (!email) {
    throw new Error("Recipient email is required.");
  }

  const html = await renderSimpleEmail({
    preview: "Response to your inquiry.",
    title: "Response to Your Inquiry",
    greeting: `Hello ${name || "Parent"},`,
    paragraphs: [
      "Thank you for contacting Grace Christian Academy.",
      "Here is our response to your inquiry.",
    ],
    detailsTitle: "Inquiry",
    details: [
      { label: "Your question", value: question },
      { label: "Our response", value: answer },
    ],
    closing: "If you have additional questions, feel free to contact us again.",
  });

  await brevo.transactionalEmails.sendTransacEmail({
    subject: "Response to Your Inquiry - Grace Christian Academy",
    htmlContent: html,
    sender,
    to: [{ email }],
  });
};

export const sendGradeLevelAnnouncementEmail = async ({
  email,
  parentName,
  gradeLevelName,
  title,
  eventDate,
  startTime,
  endTime,
  venue,
  body,
}) => {
  if (!email) {
    throw new Error("Recipient email is required.");
  }

  const html = await renderSimpleEmail({
    preview: `New announcement: ${title}`,
    title: `New Announcement: ${title}`,
    greeting: `Hello ${parentName || "Parent"},`,
    paragraphs: [
      `Grace Christian Academy has posted a new announcement for the ${gradeLevelName} grade level.`,
    ],
    detailsTitle: "Announcement Details",
    details: [
      { label: "Title", value: title },
      { label: "Grade Level", value: gradeLevelName },
      { label: "Event Date", value: eventDate },
      { label: "Start Time", value: startTime },
      { label: "End Time", value: endTime },
      { label: "Venue", value: venue },
      { label: "Details", value: body },
    ],
    closing: "Please take note of this announcement.",
  });

  await brevo.transactionalEmails.sendTransacEmail({
    subject: `New Announcement: ${title} - Grace Christian Academy`,
    htmlContent: html,
    sender,
    to: [{ email }],
  });
};

export const sendUpdatedGradeLevelAnnouncementEmail = async ({
  email,
  parentName,
  gradeLevelName,
  title,
  eventDate,
  startTime,
  endTime,
  venue,
  body,
}) => {
  if (!email) {
    throw new Error("Recipient email is required.");
  }

  const html = await renderSimpleEmail({
    preview: `Updated announcement: ${title}`,
    title: `Updated Announcement: ${title}`,
    greeting: `Hello ${parentName || "Parent"},`,
    paragraphs: [
      `Grace Christian Academy has updated a previously posted announcement for the ${gradeLevelName} grade level.`,
    ],
    detailsTitle: "Updated Announcement Details",
    details: [
      { label: "Title", value: title },
      { label: "Grade Level", value: gradeLevelName },
      { label: "Event Date", value: eventDate },
      { label: "Start Time", value: startTime },
      { label: "End Time", value: endTime },
      { label: "Venue", value: venue },
      { label: "Updated Details", value: body },
    ],
    closing: "Please review the updated announcement and take note of any changes.",
  });

  await brevo.transactionalEmails.sendTransacEmail({
    subject: `Updated Announcement: ${title} - Grace Christian Academy`,
    htmlContent: html,
    sender,
    to: [{ email }],
  });
};
