const Ngo = require("../models/Ngo");
const Medicine = require("../models/Medicine");
const Request = require("../models/Request");
const Review = require("../models/Review");
const Fund = require("../models/Fund");
const Ticket = require("../models/Ticket");
const VolunteerNeed = require("../models/VolunteerNeed");
const AiLog = require("../models/AiLog");
const { recordAudit } = require("../utils/safety");

function maskRequestForUser(r, user, myMedIds) {
  const obj = typeof r.toJSON === "function" ? r.toJSON() : { ...r };
  if (!user) {
    return {
      ...obj,
      receiverPhone: "",
      receiverArea: obj.receiverArea ? obj.receiverArea.split(",")[0] : ""
    };
  }
  if (user.role === "admin") return obj;
  if (user.role === "ngo" && user.ngoId === obj.ngoId) return obj;
  if (user.role === "receiver" && obj.receiverId === user.userId) return obj;
  if (user.role === "donor" && myMedIds.has(obj.medId)) {
    return { ...obj, receiverPhone: "" };
  }
  return { ...obj, receiverPhone: "", receiverArea: "" };
}

async function bootstrap(req, res, next) {
  try {
    const [ngos, medicines, requests, reviews, funds, tickets, volunteerNeeds, aiLogs] = await Promise.all([
      Ngo.find({}),
      Medicine.find({}).sort({ createdAt: -1 }),
      Request.find({}).sort({ createdAt: -1 }),
      Review.find({}).sort({ createdAt: -1 }),
      Fund.find({}).sort({ createdAt: -1 }),
      Ticket.find({}).sort({ createdAt: -1 }),
      VolunteerNeed.find({}).sort({ createdAt: -1 }),
      AiLog.find({}).sort({ createdAt: -1 }).limit(40)
    ]);

    const user = req.user || null;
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

    await recordAudit(req.user, "TICKET_REPLIED", "ticket", doc.ticketId, `status=${doc.status}`);
    res.json({ ok: true, ticket: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = { bootstrap, addReview, addFundDonation, addTicket, replyTicket };
