import React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import { emailStyles } from "./emailStyles.js";

const ApplicationApprovalEmail = ({
  applicationNo,
  applicantName,
  subDate,
  fromTime,
  toTime,
}) => {
  return React.createElement(
    Html,
    null,

    React.createElement(Head, null),

    React.createElement(
      Preview,
      null,
      "Your Grace Christian Academy application has been approved.",
    ),

    React.createElement(
      Body,
      {
        style: emailStyles.body,
      },

      React.createElement(
        Container,
        {
          style: emailStyles.container,
        },

        React.createElement(
          Heading,
          {
            style: emailStyles.heading,
          },
          "Application Approved!",
        ),

        React.createElement(
          Text,
          {
            style: emailStyles.text,
          },
          `Dear ${applicantName},`,
        ),

        React.createElement(
          Text,
          {
            style: emailStyles.text,
          },
          "We are pleased to inform you that your application to Grace Christian Academy has been approved.",
        ),

        React.createElement(
          Section,
          {
            style: emailStyles.details,
          },

          React.createElement(
            Text,
            {
              style: emailStyles.detail,
            },
            React.createElement("strong", null, "Application No.: "),
            applicationNo,
          ),

          React.createElement(
            Text,
            {
              style: emailStyles.detail,
            },
            React.createElement("strong", null, "Schedule Date: "),
            subDate,
          ),

          React.createElement(
            Text,
            {
              style: emailStyles.detail,
            },
            React.createElement("strong", null, "Time: "),
            `${fromTime} – ${toTime}`,
          ),
        ),

        React.createElement(
          Text,
          {
            style: emailStyles.text,
          },
          "Please make sure to arrive on time for your scheduled submission and assessment.",
        ),

        React.createElement(
          Text,
          {
            style: emailStyles.footer,
          },
          "Grace Christian Academy",
        ),
      ),
    ),
  );
};

export default ApplicationApprovalEmail;
