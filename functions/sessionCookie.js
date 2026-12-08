export const SESSION_DURATION_MS = 60 * 60 * 1000;

// Read env vars inside the functions so values loaded by dotenv after this
// module is imported are still picked up.
const isProduction = () => process.env.NODE_ENV === "production";

const isSecureCookie = () => {
  if (process.env.COOKIE_SECURE !== undefined) {
    return process.env.COOKIE_SECURE === "true";
  }

  return isProduction();
};

// The cookie is host-only in production. The __Host- prefix makes browsers
// reject any attempt to set it with a Domain attribute, which prevents a
// sibling subdomain from overwriting the session cookie.
export const getSessionCookieName = () => {
  const canUseHostPrefix =
    isProduction() && isSecureCookie() && !process.env.COOKIE_DOMAIN;

  return canUseHostPrefix ? "__Host-gca_session" : "gca_session";
};

// Default to Lax because the frontend and API are deployed on the same site.
// Lax blocks the cookie on cross-site POST/PATCH/DELETE requests, which is the
// main CSRF vector. Only set COOKIE_SAME_SITE=none if the deployment is truly
// cross-site (and then CSRF tokens are also required).
const baseCookieOptions = () => {
  const sameSite = process.env.COOKIE_SAME_SITE || "lax";

  return {
    httpOnly: true,
    secure: isSecureCookie(),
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
