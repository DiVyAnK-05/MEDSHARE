const User = require("../models/User");
const Ngo = require("../models/Ngo");
const Medicine = require("../models/Medicine");
const Request = require("../models/Request");
const Ticket = require("../models/Ticket");
const AuditLog = require("../models/AuditLog");
const { ensureSeeded } = require("../utils/seedData");
const { recordAudit } = require("../utils/safety");

async function summary(req, res, next) {
  try {
    const [users, ngos, medicines, requests, tickets, auditLogs] = await Promise.all([
      User.countDocuments({}),
      Ngo.find({}),
      Medicine.countDocuments({}),
      Request.countDocuments({}),
      Ticket.countDocuments({ status: { $ne: "resolved" } }),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(30)
    ]);

    res.json({
      ok: true,
      totals: { users, ngos: ngos.length, medicines, requests, openTickets: tickets },
      ngos: ngos.map((n) => n.toJSON()),
      auditLogs
    });
  } catch (err) {
    next(err);
  }
}

async function resetSeed(req, res, next) {
  try {
    if (req.user.role !== "admin" && process.env.ALLOW_DEMO_LOGIN === "false") {
      return res.status(403).json({ ok: false, error: "Admin permission required." });
    }
    await ensureSeeded(true);
    await recordAudit(req.user, "DEMO_STATE_RESET", "system", "all", "Reset database to initial pilot seed");
    res.json({ ok: true, message: "Database reset to initial KIET pilot seed." });
  } catch (err) {
    next(err);
  }
}

module.exports = { summary, resetSeed };
