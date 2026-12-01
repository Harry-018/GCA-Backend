import { verifyToken } from "../functions/tokenGenerator.js";
import { SESSION_COOKIE_NAME } from "../functions/sessionCookie.js";

export const authenticate = (req, res, next) => {
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  const authHeader = req.headers.authorization;
  const headerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length)
      : null;

  // Cookie sessions are the default; the bearer fallback keeps older clients
  // working while they migrate.
  const token = cookieToken || headerToken;

  if (!token) {
    return res.status(401).json({ message: "No session provided" });
  }

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ message: "Session expired, please log in again" });
    }
    return res.status(401).json({ message: "Invalid token" });
  }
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
