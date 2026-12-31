const Notification = require("../models/Notification");
const PushSubscription = require("../models/PushSubscription");
const { getVapidPublicKey, isVapidConfigured } = require("../utils/notify");

async function vapidKey(req, res) {
  res.json({
    ok: true,
    pushEnabled: isVapidConfigured(),
    publicKey: getVapidPublicKey()
  });
}

async function subscribe(req, res, next) {
  try {
    const sub = req.body || {};
    if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
      return res.status(400).json({ ok: false, error: "Invalid push subscription payload." });
    }
    await PushSubscription.findOneAndUpdate(
      { endpoint: sub.endpoint },
      {
        userId: req.user.userId,
        role: req.user.role,
        ngoId: req.user.ngoId || "",
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }
      },
      { upsert: true, new: true }
    );
    res.status(201).json({ ok: true, message: "Browser & phone notifications enabled." });
  } catch (err) {
    next(err);
  }
}

async function listMy(req, res, next) {
  try {
    let query = {};
    if (req.user.role === "admin") {
      query = {};
    } else if (req.user.role === "ngo" && req.user.ngoId) {
      query = { $or: [{ userId: req.user.userId }, { ngoId: req.user.ngoId }, { role: "all" }] };
    } else {
      query = { $or: [{ userId: req.user.userId }, { role: "all" }] };
    }
    const items = await Notification.find(query).sort({ createdAt: -1 }).limit(30);
    res.json({ ok: true, notifications: items.map((n) => n.toJSON()) });
  } catch (err) {
    next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    const query =
      req.user.role === "admin"
        ? {}
        : req.user.role === "ngo" && req.user.ngoId
        ? { $or: [{ userId: req.user.userId }, { ngoId: req.user.ngoId }] }
        : { userId: req.user.userId };
    await Notification.updateMany(query, { $set: { read: true } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { vapidKey, subscribe, listMy, markAllRead };
