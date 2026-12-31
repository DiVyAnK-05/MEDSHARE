const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Ngo = require("../models/Ngo");
const { signAuthToken, setAuthCookie, clearAuthCookie } = require("../middleware/auth");
const { recordAudit } = require("../utils/safety");

async function register(req, res, next) {
  try {
    const { name, email, pass, password, phone = "", area = "", role = "donor", donorType = "Household Donor" } = req.body;
    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPass = (pass || password || "").trim();

    if (cleanName.length < 2) {
      return res.status(400).json({ ok: false, error: "Please enter your full name." });
    }
    if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
      return res.status(400).json({ ok: false, error: "Please enter a valid email address." });
    }
    if (cleanPass.length < 4) {
      return res.status(400).json({ ok: false, error: "Password must be at least 4 characters." });
    }

    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ ok: false, error: "An account with this email already exists. Please sign in instead." });
    }

    // Security rule: public registration only permits donor or receiver
    const safeRole = role === "receiver" ? "receiver" : "donor";
    const passwordHash = await bcrypt.hash(cleanPass, 10);

    const created = await User.create({
      userId: "u_" + Date.now(),
      role: safeRole,
      name: cleanName,
      email: cleanEmail,
      phone: (phone || "").trim() || "+91 98XXX XXXXX",
      area: (area || "").trim() || "KIET Ghaziabad",
      passwordHash,
      donorType: donorType || "Household Donor",
      badge: safeRole === "receiver" ? "Community Receiver" : "Registered Donor",
      consentGiven: true,
      consentAt: new Date()
    });

    const userObj = created.toJSON();
    const token = signAuthToken(userObj);
    setAuthCookie(res, token);
    await recordAudit(userObj, "USER_REGISTER", "user", userObj.id, `Registered as ${safeRole}`);

    res.status(201).json({ ok: true, user: userObj });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, pass, password, expectedRole } = req.body;
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPass = pass || password || "";

    const userDoc = await User.findOne({ email: cleanEmail }).select("+passwordHash");
    if (!userDoc) {
      return res.status(401).json({ ok: false, error: "Invalid email or password." });
    }
    if (userDoc.status === "pending") {
      return res.status(403).json({ ok: false, error: "This NGO application is pending approval by Admin Divyank." });
    }
    if (userDoc.status !== "active") {
      return res.status(403).json({ ok: false, error: "This account is suspended. Contact Admin Divyank." });
    }

    const match = await bcrypt.compare(cleanPass, userDoc.passwordHash);
    if (!match) {
      return res.status(401).json({ ok: false, error: "Invalid email or password." });
    }

    if (expectedRole && userDoc.role !== expectedRole) {
      return res.status(403).json({
        ok: false,
        error: `This account belongs to the ${userDoc.role.toUpperCase()} portal, not ${expectedRole.toUpperCase()}.`
      });
    }

    if (userDoc.role === "ngo" && userDoc.ngoId) {
      await Ngo.updateOne(
        { ngoId: userDoc.ngoId },
        {
          $inc: { weeklyLogins: 1 },
          $set: { lastActive: new Date().toISOString().slice(0, 16).replace("T", " ") }
        }
      );
    }

    const userObj = userDoc.toJSON();
    const token = signAuthToken(userObj);
    setAuthCookie(res, token);
    await recordAudit(userObj, "USER_LOGIN", "user", userObj.id, `Signed in (${userObj.role})`);

    res.json({ ok: true, user: userObj });
  } catch (err) {
    next(err);
  }
}

async function quickDemoLogin(req, res, next) {
  try {
    if (process.env.ALLOW_DEMO_LOGIN === "false") {
      return res.status(403).json({ ok: false, error: "Demo login is disabled in this environment." });
    }
    const { role, userId } = req.body || {};
    const query = userId ? { userId, status: "active" } : { role: role || "donor", status: "active" };
    const userDoc = await User.findOne(query);
    if (!userDoc) {
      return res.status(404).json({ ok: false, error: "Demo account not found." });
    }

    if (userDoc.role === "ngo" && userDoc.ngoId) {
      await Ngo.updateOne(
        { ngoId: userDoc.ngoId },
        {
          $inc: { weeklyLogins: 1 },
          $set: { lastActive: new Date().toISOString().slice(0, 16).replace("T", " ") }
        }
      );
    }

    const userObj = userDoc.toJSON();
    const token = signAuthToken(userObj);
    setAuthCookie(res, token);
    res.json({ ok: true, user: userObj });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res) {
  clearAuthCookie(res);
  res.json({ ok: true });
}

async function me(req, res) {
  res.json({ ok: true, user: req.user || null });
}

module.exports = { register, login, quickDemoLogin, logout, me };
