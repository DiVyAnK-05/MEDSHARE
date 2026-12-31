const User = require("../models/User");
const Ngo = require("../models/Ngo");
const Medicine = require("../models/Medicine");
const Request = require("../models/Request");
const Ticket = require("../models/Ticket");
const AuditLog = require("../models/AuditLog");
const { ensureSeeded } = require("../utils/seedData");
const { recordAudit } = require("../utils/safety");
const { dispatchNotification } = require("../utils/notify");

async function summary(req, res, next) {
  try {
    const [users, ngos, medicines, requests, tickets, auditLogs] = await Promise.all([
      User.countDocuments({}),
      Ngo.find({}),
      Medicine.countDocuments({}),
      Request.countDocuments({}),
      Ticket.countDocuments({ status: { $ne: "resolved" } }),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(40)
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

async function setNgoApproval(req, res, next) {
  try {
    const { ngoId } = req.params;
    const { approvalStatus } = req.body || {};
    if (!["approved", "pending", "suspended"].includes(approvalStatus)) {
      return res.status(400).json({ ok: false, error: "Invalid approvalStatus." });
    }

    const ngo = await Ngo.findOneAndUpdate(
      { ngoId },
      { $set: { approvalStatus, role: approvalStatus === "approved" ? "Verified Partner NGO" : "Suspended / Pending NGO" } },
      { new: true }
    );
    if (!ngo) return res.status(404).json({ ok: false, error: "NGO not found." });

    const userStatus = approvalStatus === "approved" ? "active" : approvalStatus;
    await User.updateMany({ ngoId }, { $set: { status: userStatus, badge: approvalStatus === "approved" ? "Verified Partner NGO" : "Pending Verification" } });

    await dispatchNotification({
      ngoId,
      role: "ngo",
      email: ngo.contactEmail || "",
      phone: ngo.contactPhone || "",
      channel: "sms",
      title: `NGO Partner Status: ${approvalStatus.toUpperCase()}`,
      message:
        approvalStatus === "approved"
          ? `${ngo.name} is now verified and active on MedShare! Sign in to review your verification queue.`
          : `${ngo.name} status updated to ${approvalStatus} by Admin.`,
      url: "/login.html"
    });

    await recordAudit(req.user, `NGO_${approvalStatus.toUpperCase()}`, "ngo", ngoId, ngo.name);
    res.json({ ok: true, ngo: ngo.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function recallBatch(req, res, next) {
  try {
    const { medId, batchNumber, reason } = req.body || {};
    const cleanReason = String(reason || "Safety recall issued by Platform Admin / Pharmacist").trim();

    let query = null;
    if (medId) query = { medId };
    else if (batchNumber) query = { batchNumber: String(batchNumber).trim() };
    else return res.status(400).json({ ok: false, error: "Provide medId or batchNumber to recall." });

    const meds = await Medicine.find(query);
    if (!meds.length) {
      return res.status(404).json({ ok: false, error: "No matching medicine batch found." });
    }

    const medIds = meds.map((m) => m.medId);
    await Medicine.updateMany({ medId: { $in: medIds } }, { $set: { status: "recalled" } });

    const affectedReqs = await Request.find({ medId: { $in: medIds } });
    for (const r of affectedReqs) {
      await dispatchNotification({
        userId: r.receiverId,
        ngoId: r.ngoId,
        role: "receiver",
        phone: r.receiverPhone,
        channel: "recall",
        title: `URGENT BATCH RECALL: ${r.medName}`,
        message: `STOP USING ${r.medName}. Reason: ${cleanReason}. ${r.ngoName} will collect the pack immediately.`,
        url: "/dashboard.html"
      });
    }

    for (const m of meds) {
      await dispatchNotification({
        userId: m.donorUserId,
        ngoId: m.ngoId,
        role: "donor",
        channel: "recall",
        title: `Recall Notice: ${m.name}`,
        message: `Item ${m.name} (${m.medId}) has been quarantined/recalled. Reason: ${cleanReason}`,
        url: "/dashboard.html"
      });
    }

    await recordAudit(req.user, "BATCH_RECALL", "medicine", medIds.join(","), `${cleanReason} (notified ${affectedReqs.length} receivers)`);
    res.json({
      ok: true,
      recalledCount: meds.length,
      notifiedReceivers: affectedReqs.length,
      message: `Recalled ${meds.length} listing(s) and alerted ${affectedReqs.length} receiver(s).`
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

module.exports = { summary, setNgoApproval, recallBatch, resetSeed };
