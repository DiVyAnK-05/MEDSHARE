const Medicine = require("../models/Medicine");
const Ngo = require("../models/Ngo");
const AiLog = require("../models/AiLog");
const { validateDonationSafety, resolveMedicineNgo, recordAudit } = require("../utils/safety");
const { dispatchNotification } = require("../utils/notify");

async function list(req, res, next) {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const docs = await Medicine.find(filter).sort({ createdAt: -1 });
    res.json({ ok: true, medicines: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const doc = await Medicine.findOne({ medId: req.params.id });
    if (!doc) return res.status(404).json({ ok: false, error: "Medicine listing not found." });
    res.json({ ok: true, medicine: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const payload = req.body || {};
    const safety = validateDonationSafety(payload);

    if (!safety.ok) {
      await AiLog.create({
        logId: "ai_" + Date.now(),
        medName: payload.name || "Unnamed Upload",
        result: "BLOCKED",
        confidence: payload.aiReport?.confidence || 32,
        reason: safety.error,
        time: new Date().toISOString().slice(0, 16).replace("T", " ")
      });
      return res.status(400).json({ ok: false, error: safety.error });
    }

    const ngos = await Ngo.find({});
    const resolved = resolveMedicineNgo(payload, ngos);

    const medId = payload.id || "med_" + Date.now();
    const created = await Medicine.create({
      medId,
      donationType: payload.donationType === "essentials" ? "essentials" : "medicine",
      donorUserId: req.user.userId,
      donorName: req.user.name,
      donorType: payload.donorType || req.user.donorType || "Household Donor",
      ngoId: payload.ngoId || resolved.id,
      ngoName: payload.ngoName || resolved.name,
      approvedByNgoId: "",
      approvedByNgoName: "",
      hubId: payload.hubId || "hub_kiet_gate",
      area: payload.area || req.user.area || "KIET Ghaziabad",
      lat: Number(payload.lat || 28.7529),
      lng: Number(payload.lng || 77.4988),
      name: String(payload.name || "").trim(),
      salt: String(payload.salt || "").trim(),
      brand: String(payload.brand || "").trim(),
      category: payload.category || "First Aid & OTC",
      quantity: String(payload.quantity || "1 Pack").trim(),
      batchNumber: String(payload.batchNumber || "").trim(),
      expiry: payload.expiry || "N/A",
      isHighValue: Boolean(payload.isHighValue),
      isCriticalDisease: Boolean(payload.isCriticalDisease),
      pricingMode: payload.pricingMode === "subsidized" ? "subsidized" : "free",
      priceAmount: payload.pricingMode === "subsidized" ? Number(payload.priceAmount || 0) : 0,
      handoverMode: payload.handoverMode || "dropoff",
      pickupWindow: payload.pickupWindow || "Flexible Today",
      conditionNotes: String(payload.conditionNotes || "").trim(),
      frontImg: payload.frontImg || "images/sample-med-front.svg",
      expiryImg: payload.expiryImg || "images/sample-med-expiry.svg",
      assignedEmployee: "",
      status: "pending_ngo",
      aiReport: payload.aiReport || {},
      createdAtStr: new Date().toISOString().slice(0, 10)
    });

    await AiLog.create({
      logId: "ai_" + Date.now(),
      medName: created.name,
      result: "PASSED",
      confidence: created.aiReport?.confidence || 94,
      reason: `Server & OCR verified expiry ${created.expiry}`,
      time: new Date().toISOString().slice(0, 16).replace("T", " ")
    });

    await dispatchNotification({
      ngoId: created.ngoId,
      role: "ngo",
      channel: "push",
      title: "New AI-Passed Donation in Queue",
      message: `${created.donorName} uploaded ${created.name} (${created.quantity}) for verification.`,
      url: "/dashboard.html"
    });

    await recordAudit(req.user, "DONATION_SUBMITTED", "medicine", medId, `Submitted ${created.name}`);
    res.status(201).json({ ok: true, medicine: created.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const doc = await Medicine.findOne({ medId: req.params.id });
    if (!doc) return res.status(404).json({ ok: false, error: "Medicine listing not found." });

    const { status, assignedEmployee, approvedByNgoId, approvedByNgoName, pharmacistChecklist } = req.body || {};
    if (!["approved", "rejected", "pending_ngo", "reserved", "delivered", "recalled"].includes(status)) {
      return res.status(400).json({ ok: false, error: "Invalid medicine status." });
    }

    if (req.user.role === "ngo") {
      if (doc.ngoId && req.user.ngoId && doc.ngoId !== req.user.ngoId) {
        return res.status(403).json({ ok: false, error: "Forbidden: this donation belongs to another NGO queue." });
      }
      doc.approvedByNgoId = req.user.ngoId || approvedByNgoId || doc.ngoId;
      doc.approvedByNgoName = req.user.name || approvedByNgoName || doc.ngoName;
      doc.ngoId = doc.approvedByNgoId;
      doc.ngoName = doc.approvedByNgoName;
    } else if (approvedByNgoId) {
      doc.approvedByNgoId = approvedByNgoId;
      doc.approvedByNgoName = approvedByNgoName || doc.ngoName;
      doc.ngoId = approvedByNgoId;
      doc.ngoName = doc.approvedByNgoName;
    }

    if (pharmacistChecklist) {
      doc.pharmacistChecklist = {
        ...pharmacistChecklist,
        reviewerName: req.user.name,
        checkedAt: new Date().toISOString().slice(0, 16).replace("T", " ")
      };
    }

    doc.status = status;
    if (assignedEmployee !== undefined) doc.assignedEmployee = assignedEmployee;
    await doc.save();

    if (status === "approved" && doc.approvedByNgoId) {
      await Ngo.updateOne({ ngoId: doc.approvedByNgoId }, { $inc: { verifiedCount: 1 } });
    }

    await dispatchNotification({
      userId: doc.donorUserId,
      role: "donor",
      channel: "sms",
      title: status === "approved" ? "Donation Approved & Live!" : `Donation ${status}`,
      message:
        status === "approved"
          ? `${doc.name} verified by ${doc.approvedByNgoName || doc.ngoName} (Runner: ${doc.assignedEmployee || "Assigned"}).`
          : `Status updated to ${status} for ${doc.name}.`,
      url: "/dashboard.html"
    });

    await recordAudit(req.user, `MEDICINE_${status.toUpperCase()}`, "medicine", doc.medId, doc.name);
    res.json({ ok: true, medicine: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function logFailedAI(req, res, next) {
  try {
    const { medName, reason, confidence } = req.body || {};
    const entry = await AiLog.create({
      logId: "ai_" + Date.now(),
      medName: medName || "Unnamed Upload",
      result: "BLOCKED",
      confidence: Number(confidence || 38),
      reason: reason || "Blocked by AI Dual-Photo Gate",
      time: new Date().toISOString().slice(0, 16).replace("T", " ")
    });
    res.status(201).json({ ok: true, log: entry.toJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getById, create, updateStatus, logFailedAI };
