import React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Section,
  Text,
} from "@react-email/components";
import { emailStyles } from "./emailStyles.js";

const TuitionReminderEmail = ({
  parentName,

  templateSubject,
  templateBody,
}) => {
  return React.createElement(
    Html,
    null,

    React.createElement(Head, null),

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
          templateSubject,
        ),

        React.createElement(
          Text,
          {
            style: emailStyles.text,
          },
          `Dear ${parentName},`,
        ),

        React.createElement(
          Text,
          {
            style: emailStyles.text,
          },
          templateBody,
        ),

        React.createElement(Section, {
          style: emailStyles.details,
        }),

        React.createElement(
          Text,
          {
            style: emailStyles.text,
          },
          "If you have already completed your payment, you may disregard this reminder.",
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

export default TuitionReminderEmail;
