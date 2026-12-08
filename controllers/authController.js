import * as auth from "../models/auth.js";
import { generateToken } from "../functions/tokenGenerator.js";
import {
  getSessionCookieName,
  SESSION_DURATION_MS,
  sessionCookieOptions,
  clearSessionCookieOptions,
} from "../functions/sessionCookie.js";
import { comparePassword } from "../functions/passwordHashing.js";
import { logAdminActivity } from "../models/activityLogsModel.js";

const toPublicUser = (account) => ({
  user_id: account.user_id,
  email: account.email,
  role: account.role,
  full_name: `${account.first_name} ${account.last_name}`,
});

export const authenticateUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "email and password are required",
      });
    }
    const account = await auth.getAccount(email);

    if (!account) {
      return res.status(400).json({ message: "email or password incorrect" });
    }

    if (account.account_status !== "active") {
      return res
        .status(403)
        .json({ message: "Account is pending or disabled" });
    }

    const isMatch = await comparePassword(password, account.password);

    if (!isMatch) {
      return res
        .status(400)
        .json({ message: "Email or password is incorrect" });
    }

    if (isMatch && account.role === "admin") {
      await logAdminActivity({
        user_id: account.user_id,
        user_action: "Logged In",
        user_module: "Authentication",
        description: "Admin successfully logged in.",
      });
    }

    const tokenPayload = {
      user_id: account.user_id,
      role: account.role,
    };

    // Only include the version once the column exists, so deployments that have
    // not run the migration keep working with pre-migration tokens.
    if (account.token_version !== undefined && account.token_version !== null) {
      tokenPayload.tv = Number(account.token_version);
    }

    const token = generateToken(
      tokenPayload,
      Math.floor(SESSION_DURATION_MS / 1000),
    );

    res.cookie(getSessionCookieName(), token, sessionCookieOptions());

    res.status(200).json({
      message: "success login",
      data: {
        user: toPublicUser(account),
      },
    });
  } catch (error) {
    console.error("Login failed:", error);

    res.status(500).json({
      message: "Internal server error" });
  }
};

// Used by the frontend on load to replace the persisted user hint with the
// current database state. The cookie is the only source of truth.
export const getCurrentUser = async (req, res) => {
  try {
    const account = await auth.getAccountById(req.user.user_id);

    if (!account || account.account_status !== "active") {
      return res.status(401).json({ message: "Session is no longer valid" });
    }

    res.status(200).json({
      data: {
        user: toPublicUser(account),
      },
    });
  } catch (error) {
    console.error("Failed to load current user:", error);

    res.status(500).json({ message: "Internal server error" });
  }
};

export const logoutUser = (req, res) => {
  res.clearCookie(getSessionCookieName(), clearSessionCookieOptions());

  res.status(200).json({ message: "success logout" });
};
