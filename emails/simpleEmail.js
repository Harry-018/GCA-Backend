import React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import { emailStyles } from "./emailStyles.js";

const SimpleEmail = ({
  preview,
  title,
  greeting,
  paragraphs = [],
  detailsTitle,
  details = [],
  actionUrl,
  actionLabel = "Open Link",
  closing,
}) => {
  const nodes = [
    React.createElement(Head, { key: "head" }),
    React.createElement(
      Preview,
      { key: "preview" },
      preview || title || "Grace Christian Academy",
    ),
  ];

  const content = [
    React.createElement(Heading, { key: "title", style: emailStyles.heading }, title),
  ];

  if (greeting) {
    content.push(
      React.createElement(Text, { key: "greeting", style: emailStyles.text }, greeting),
    );
  }

  paragraphs.forEach((paragraph, index) => {
    if (!paragraph) return;

    content.push(
      React.createElement(
        Text,
        { key: `paragraph-${index}`, style: emailStyles.text },
        paragraph,
      ),
    );
  });

  if (detailsTitle) {
    content.push(
      React.createElement(
        Text,
        { key: "details-title", style: emailStyles.detailsTitle },
        detailsTitle,
      ),
    );
  }

  if (details.length > 0) {
    content.push(
      React.createElement(
        Section,
        { key: "details", style: emailStyles.details },
        details.map(({ label, value }, index) =>
          React.createElement(
            Text,
            { key: `detail-${index}`, style: emailStyles.detail },
            React.createElement(
              "strong",
              { style: emailStyles.detailLabel },
              `${label}: `,
            ),
            value == null || value === "" ? "Not specified" : value,
          ),
        ),
      ),
    );
  }

  if (actionUrl) {
    content.push(
      React.createElement(
        Section,
        { key: "action", style: emailStyles.actionSection },
        React.createElement(
          Button,
          { href: actionUrl, style: emailStyles.button },
          actionLabel,
        ),
      ),
      React.createElement(
        Text,
        { key: "action-help", style: emailStyles.mutedSmall },
        "If the button does not work, copy and paste this link into your browser:",
      ),
      React.createElement(
        Text,
        { key: "action-link", style: emailStyles.link },
        actionUrl,
      ),
    );
  }

  if (closing) {
    content.push(
      React.createElement(Text, { key: "closing", style: emailStyles.text }, closing),
    );
  }

  content.push(
    React.createElement(
      Text,
      { key: "footer", style: emailStyles.footer },
      "Grace Christian Academy",
    ),
  );

  nodes.push(
    React.createElement(
      Body,
      { key: "body", style: emailStyles.body },
      React.createElement(
        Container,
        { key: "container", style: emailStyles.container },
        content,
      ),
    ),
  );

  return React.createElement(Html, null, nodes);
};

export default SimpleEmail;
