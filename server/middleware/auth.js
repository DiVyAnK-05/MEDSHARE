const jwt = require("jsonwebtoken");
const User = require("../models/User");

const COOKIE_NAME = "medshare_token";

function getJwtSecret() {
  return process.env.JWT_SECRET || "medshare_dev_fallback_secret_change_in_env";
}

function signAuthToken(user) {
  return jwt.sign(
    {
      userId: user.userId || user.id,
      role: user.role,
      ngoId: user.ngoId || ""
    },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });
}

async function attachUser(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      req.user = null;
      return next();
    }
    const payload = jwt.verify(token, getJwtSecret());
    const user = await User.findOne({ userId: payload.userId, status: "active" });
    req.user = user ? user.toJSON() : null;
    next();
  } catch (err) {
    req.user = null;
    next();
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ ok: false, error: "Authentication required. Please sign in." });
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: "Authentication required." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        ok: false,
        error: `Access denied: requires ${roles.join(" or ")} role.`
      });
    }
    next();
  };
}

module.exports = {
  COOKIE_NAME,
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  attachUser,
  requireAuth,
  requireRole
};
