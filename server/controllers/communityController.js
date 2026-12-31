const Ngo = require("../models/Ngo");
const Medicine = require("../models/Medicine");
const Request = require("../models/Request");
const Review = require("../models/Review");
const Fund = require("../models/Fund");
const Ticket = require("../models/Ticket");
const VolunteerNeed = require("../models/VolunteerNeed");
const AiLog = require("../models/AiLog");
const Notification = require("../models/Notification");
const AuditLog = require("../models/AuditLog");
const { recordAudit } = require("../utils/safety");
const { dispatchNotification, getVapidPublicKey, isVapidConfigured } = require("../utils/notify");

function maskRequestForUser(r, user, myMedIds) {
  const obj = typeof r.toJSON === "function" ? r.toJSON() : { ...r };
  if (!user) {
    return {
      ...obj,
      receiverPhone: "",
      receiverArea: obj.receiverArea ? obj.receiverArea.split(",")[0] : "",
      handoverOtp: "",
      prescriptionImg: ""
    };
  }
  if (user.role === "admin") return obj;
  if (user.role === "ngo" && user.ngoId === obj.ngoId) {
    // NGO sees receiver info & prescription to verify, while receiver holds the secret handoverOtp
    return { ...obj, handoverOtp: "" };
  }
  if (user.role === "receiver" && obj.receiverId === user.userId) return obj;
  if (user.role === "donor" && myMedIds.has(obj.medId)) {
    return { ...obj, receiverPhone: "", handoverOtp: "", prescriptionImg: "" };
  }
  return { ...obj, receiverPhone: "", receiverArea: "", handoverOtp: "", prescriptionImg: "" };
}

async function bootstrap(req, res, next) {
  try {
    const user = req.user || null;

    let notifQuery = { role: "all" };
    if (user) {
      if (user.role === "admin") notifQuery = {};
      else if (user.role === "ngo" && user.ngoId) {
        notifQuery = { $or: [{ userId: user.userId }, { ngoId: user.ngoId }, { role: "all" }] };
      } else {
        notifQuery = { $or: [{ userId: user.userId }, { role: "all" }] };
      }
    }

    const [ngos, medicines, requests, reviews, funds, tickets, volunteerNeeds, aiLogs, notifications, auditLogs] = await Promise.all([
      Ngo.find({}),
      Medicine.find({}).sort({ createdAt: -1 }),
      Request.find({}).sort({ createdAt: -1 }),
      Review.find({}).sort({ createdAt: -1 }),
      Fund.find({}).sort({ createdAt: -1 }),
      Ticket.find({}).sort({ createdAt: -1 }),
      VolunteerNeed.find({}).sort({ createdAt: -1 }),
      AiLog.find({}).sort({ createdAt: -1 }).limit(40),
      Notification.find(notifQuery).sort({ createdAt: -1 }).limit(25),
      user && user.role === "admin" ? AuditLog.find({}).sort({ createdAt: -1 }).limit(30) : Promise.resolve([])
    ]);

    const medList = medicines.map((m) => m.toJSON());
    const myMedIds = new Set(user ? medList.filter((m) => m.donorUserId === user.userId).map((m) => m.id) : []);

    const safeRequests = requests.map((r) => maskRequestForUser(r, user, myMedIds));

    const ngoActivity = {};
    ngos.forEach((n) => {
      ngoActivity[n.ngoId] = { logins: n.weeklyLogins || 0, lastActive: n.lastActive || "" };
    });

    res.json({
      ok: true,
      currentUser: user,
      ngos: ngos.map((n) => n.toJSON()),
      medicines: medList,
      requests: safeRequests,
      reviews: reviews.map((r) => r.toJSON()),
      funds: funds.map((f) => f.toJSON()),
      tickets: tickets.map((t) => t.toJSON()),
      volunteerNeeds: volunteerNeeds.map((v) => v.toJSON()),
      aiLogs: aiLogs.map((a) => a.toJSON()),
      notifications: notifications.map((n) => n.toJSON()),
      auditLogs,
      pushEnabled: isVapidConfigured(),
      vapidPublicKey: getVapidPublicKey(),
      ngoActivity
    });
  } catch (err) {
    next(err);
  }
}

async function addReview(req, res, next) {
  try {
    const { author, role, ngo, rating, text } = req.body || {};
    if (!text || String(text).trim().length < 4) {
      return res.status(400).json({ ok: false, error: "Please write a short review message." });
    }
    const created = await Review.create({
      reviewId: "rev_" + Date.now(),
      author: String(author || req.user?.name || "Community Member").trim(),
      authorUserId: req.user?.userId || "",
      role: String(role || (req.user ? `${req.user.role.toUpperCase()} • ${req.user.area}` : "Community Member")).trim(),
      ngo: String(ngo || "Pehchaan (Ghaziabad)").trim(),
      rating: Math.min(5, Math.max(1, Number(rating || 5))),
      text: String(text).trim(),
      date: new Date().toISOString().slice(0, 10)
    });
    res.status(201).json({ ok: true, review: created.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function addFundDonation(req, res, next) {
  try {
    const { donorName, cause, ngoId, amount, message } = req.body || {};
    const numAmt = Number(amount || 0);
    if (!Number.isFinite(numAmt) || numAmt < 1) {
      return res.status(400).json({ ok: false, error: "Contribution amount must be at least ₹1." });
    }
    const created = await Fund.create({
      fundId: "fund_" + Date.now(),
      donorUserId: req.user?.userId || "",
      donorName: String(donorName || req.user?.name || "Anonymous Supporter").trim(),
      cause: String(cause || "NGO Pickup Logistics & Fuel").trim(),
      ngoId: String(ngoId || "ngo_pehchaan").trim(),
      amount: numAmt,
      message: String(message || "").trim(),
      ngoThanks: "",
      date: new Date().toISOString().slice(0, 10)
    });
    await dispatchNotification({
      ngoId: created.ngoId,
      role: "ngo",
      channel: "push",
      title: `New ₹${numAmt} Logistics Contribution!`,
      message: `${created.donorName} contributed ₹${numAmt} for ${created.cause}. Send a thank-you note in Funds & Gratitude.`,
      url: "/dashboard.html"
    });
    await recordAudit(req.user, "FUND_CONTRIBUTION", "fund", created.fundId, `₹${numAmt} to ${created.ngoId}`);
    res.status(201).json({ ok: true, fund: created.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function addTicket(req, res, next) {
  try {
    const p = req.body || {};
    if (!p.subject || !p.message) {
      return res.status(400).json({ ok: false, error: "Subject and description are required." });
    }
    const created = await Ticket.create({
      ticketId: "tkt_" + Date.now(),
      fromUserId: req.user?.userId || p.fromUserId || "guest",
      fromName: String(p.fromName || req.user?.name || "Visitor").trim(),
      fromRole: p.fromRole || req.user?.role || "visitor",
      targetRole: p.targetRole === "ngo" ? "ngo" : "admin",
      ngoId: p.ngoId || "",
      ngoName: p.ngoName || "",
      medName: p.medName || "",
      category: p.category || "general_help",
      subject: String(p.subject).trim(),
      message: String(p.message).trim(),
      status: "open",
      reply: "",
      repliedBy: ""
    });
    await dispatchNotification({
      role: created.targetRole,
      ngoId: created.targetRole === "ngo" ? created.ngoId : "",
      channel: "push",
      title: `New ${created.targetRole.toUpperCase()} Support Query`,
      message: `${created.fromName}: ${created.subject}`,
      url: "/dashboard.html"
    });
    await recordAudit(req.user, "TICKET_CREATED", "ticket", created.ticketId, created.subject);
    res.status(201).json({ ok: true, ticket: created.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function replyTicket(req, res, next) {
  try {
    const doc = await Ticket.findOne({ ticketId: req.params.id });
    if (!doc) return res.status(404).json({ ok: false, error: "Ticket not found." });

    if (req.user.role === "ngo" && req.user.ngoId && doc.ngoId && doc.ngoId !== req.user.ngoId) {
      return res.status(403).json({ ok: false, error: "Forbidden: ticket belongs to another NGO." });
    }

    const { reply, status, repliedBy } = req.body || {};
    if (reply !== undefined) doc.reply = String(reply).trim();
    if (status && ["open", "in_review", "resolved"].includes(status)) doc.status = status;
    doc.repliedBy = repliedBy || req.user.name;
    await doc.save();

    if (doc.fromUserId && doc.fromUserId !== "guest" && doc.fromUserId !== "visitor") {
      await dispatchNotification({
        userId: doc.fromUserId,
        channel: "push",
        title: `Reply on "${doc.subject}"`,
        message: `${doc.repliedBy}: ${doc.reply}`,
        url: "/dashboard.html"
      });
    }

    await recordAudit(req.user, "TICKET_REPLIED", "ticket", doc.ticketId, `status=${doc.status}`);
    res.json({ ok: true, ticket: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = { bootstrap, addReview, addFundDonation, addTicket, replyTicket };
