const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const normalizeOrigin = (origin) => origin.replace(/\/$/, "");

const isLocalHostname = (hostname) =>
  hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

// In local development the Vite dev server and API run on different ports, so
// the browser sends an Origin like http://localhost:5173. Allow localhost
// origins only when the API itself is being called on localhost, so a deployed
// API still rejects localhost origins.
const isLocalDevOrigin = (origin, requestHost) => {
  try {
    const originHostname = new URL(origin).hostname;
    const requestHostname = String(requestHost || "").split(":")[0];

    return (
      isLocalHostname(originHostname) && isLocalHostname(requestHostname)
    );
  } catch {
    return false;
  }
};

// Defense-in-depth CSRF check for same-site deployments.
//
// SameSite=Lax already blocks cookies on cross-site POST/PATCH/DELETE requests.
// This middleware additionally rejects state-changing requests whose Origin or
// Referer does not match the configured frontend origin(s) or this API origin.
//
// Requests without either header (curl, server-to-server callers) are allowed,
// matching the CORS policy; browsers always send Origin on cross-origin writes.
export const createCsrfProtection = (allowedOrigins = []) => {
  const allowed = new Set(allowedOrigins.map(normalizeOrigin));

  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.get("origin");
    const referer = req.get("referer");
    const requestHost = req.get("host");
    const selfOrigin = normalizeOrigin(`${req.protocol}://${requestHost}`);

    if (origin) {
      if (
        origin === selfOrigin ||
        allowed.has(normalizeOrigin(origin)) ||
        isLocalDevOrigin(origin, requestHost)
      ) {
        return next();
      }

      return res.status(403).json({
        message: "Request blocked: invalid origin.",
      });
    }

    if (referer) {
      try {
        const refererOrigin = normalizeOrigin(new URL(referer).origin);

        if (
          refererOrigin === selfOrigin ||
          allowed.has(refererOrigin) ||
          isLocalDevOrigin(refererOrigin, requestHost)
        ) {
          return next();
        }
      } catch {
        // Fall through to the rejection below.
      }

      return res.status(403).json({
        message: "Request blocked: invalid referer.",
      });
    }

    return next();
  };
};
