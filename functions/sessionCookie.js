export const SESSION_COOKIE_NAME = "gca_session";

// Keep this in sync with the JWT lifetime used when the session is created.
export const SESSION_DURATION_MS = 60 * 60 * 1000;

// Read env vars inside the function so values loaded by dotenv after this
// module is imported are still picked up.
const baseCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production";
  const secure =
    process.env.COOKIE_SECURE !== undefined
      ? process.env.COOKIE_SECURE === "true"
      : isProduction;

  // The deployed frontend and backend live on different sites, so production
  // needs SameSite=None (which also requires Secure). Local development is
  // same-site, so Lax keeps things working over plain HTTP.
  const sameSite = process.env.COOKIE_SAME_SITE || (secure ? "none" : "lax");

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  };
};

export const sessionCookieOptions = () => ({
  ...baseCookieOptions(),
  maxAge: SESSION_DURATION_MS,
});

export const clearSessionCookieOptions = () => baseCookieOptions();
