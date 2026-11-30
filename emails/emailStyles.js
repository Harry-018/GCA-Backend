// Shared palette from the frontend Tailwind theme.
export const emailColors = {
  forestGreen: "#133215",
  parentGreen: "#2f6b45",
  parentAccent: "#3f7a4f",
  parentMint: "#a9d6b8",
  parentPale: "#d7efdd",
  limeGreen: "#92b775",
  swampGreen: "#97a97c",
  bone: "#f3f5fd",
  text: "#3b3b3b",
  muted: "#737373",
  white: "#ffffff",
};

export const emailStyles = {
  body: {
    margin: 0,
    padding: "32px 0",
    backgroundColor: emailColors.bone,
    fontFamily: "Arial, Helvetica, sans-serif",
  },

  container: {
    width: "100%",
    maxWidth: "600px",
    margin: "0 auto",
    padding: "32px",
    backgroundColor: emailColors.bone,
    border: `1px solid ${emailColors.parentMint}`,
    borderRadius: "12px",
  },

  heading: {
    margin: "0 0 20px",
    color: emailColors.parentGreen,
    fontSize: "24px",
    lineHeight: "1.3",
  },

  text: {
    margin: "0 0 14px",
    color: emailColors.text,
    fontSize: "15px",
    lineHeight: "1.6",
  },

  details: {
    margin: "24px 0",
    padding: "18px 20px",
    backgroundColor: emailColors.parentPale,
    borderLeft: `4px solid ${emailColors.limeGreen}`,
    borderRadius: "10px",
  },

  detailsTitle: {
    margin: "24px 0 8px",
    color: emailColors.parentGreen,
    fontSize: "12px",
    fontWeight: "bold",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
  },

  detail: {
    margin: "6px 0",
    color: emailColors.forestGreen,
    fontSize: "14px",
    lineHeight: "1.6",
  },

  detailLabel: {
    color: emailColors.parentAccent,
  },

  actionSection: {
    margin: "24px 0",
    textAlign: "center",
  },

  button: {
    display: "inline-block",
    padding: "12px 22px",
    backgroundColor: emailColors.parentGreen,
    borderRadius: "8px",
    color: emailColors.white,
    fontSize: "14px",
    fontWeight: "bold",
    textDecoration: "none",
  },

  mutedSmall: {
    margin: "0 0 6px",
    color: emailColors.muted,
    fontSize: "12px",
    lineHeight: "1.5",
  },

  link: {
    margin: "0 0 20px",
    color: emailColors.parentGreen,
    fontSize: "12px",
    lineHeight: "1.5",
    overflowWrap: "anywhere",
  },

  footer: {
    margin: "28px 0 0",
    paddingTop: "16px",
    borderTop: `1px solid ${emailColors.parentMint}`,
    color: emailColors.muted,
    fontSize: "12px",
  },
};
