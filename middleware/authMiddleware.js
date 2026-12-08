import { verifyToken } from "../functions/tokenGenerator.js";
import { getSessionCookieName } from "../functions/sessionCookie.js";
import { getAccountById } from "../models/auth.js";

export const authenticate = async (req, res, next) => {
  const token = req.cookies?.[getSessionCookieName()];

  if (!token) {
    return res.status(401).json({ message: "No session provided" });
  }

  let decoded;

  try {
    decoded = verifyToken(token);
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ message: "Session expired, please log in again" });
    }
    return res.status(401).json({ message: "Invalid token" });
  }

  // Tokens issued after the token_version migration carry a `tv` claim.
  // Re-check it against the database so password resets and forced logouts
  // invalidate existing sessions before the JWT expires.
  if (decoded.tv !== undefined) {
    try {
      const account = await getAccountById(decoded.user_id);

      if (!account || account.account_status !== "active") {
        return res.status(401).json({ message: "Session is no longer valid" });
      }

      const currentVersion = Number(account.token_version ?? 0);

      if (Number(decoded.tv) !== currentVersion) {
        return res.status(401).json({ message: "Session is no longer valid" });
      }

      // Use the current role so role changes take effect without re-login.
      decoded.role = account.role;
    } catch (error) {
      console.error("Session validation failed:", error);

      return res.status(500).json({ message: "Failed to validate session" });
    }
  }

  req.user = decoded;
  next();
};

export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: "you do not have permission for this action" });
    }
    next();
  };
};
