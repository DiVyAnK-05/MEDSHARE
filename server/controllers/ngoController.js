const Ngo = require("../models/Ngo");
const VolunteerNeed = require("../models/VolunteerNeed");
const Fund = require("../models/Fund");
const { recordAudit } = require("../utils/safety");

async function list(req, res, next) {
  try {
    const [ngos, volunteerNeeds] = await Promise.all([
      Ngo.find({}).sort({ verifiedCount: -1 }),
      VolunteerNeed.find({}).sort({ createdAt: -1 })
    ]);
    res.json({
      ok: true,
      ngos: ngos.map((n) => n.toJSON()),
      volunteerNeeds: volunteerNeeds.map((v) => v.toJSON())
    });
  } catch (err) {
    next(err);
  }
}

async function createVolunteerNeed(req, res, next) {
  try {
    const payload = req.body || {};
    if (!payload.title || !payload.schedule) {
      return res.status(400).json({ ok: false, error: "Title and schedule are required." });
    }

    const ngoId = req.user.role === "ngo" && req.user.ngoId ? req.user.ngoId : payload.ngoId || "ngo_pehchaan";
    const ngoDoc = await Ngo.findOne({ ngoId });

    const created = await VolunteerNeed.create({
      needId: "vol_" + Date.now(),
      ngoId,
      ngoName: ngoDoc?.name || payload.ngoName || req.user.name,
      type: payload.type === "urgent_supply" ? "urgent_supply" : "volunteer",
      title: String(payload.title).trim(),
      area: String(payload.area || ngoDoc?.area || "Ghaziabad").trim(),
      schedule: String(payload.schedule).trim(),
      description: String(payload.description || "").trim(),
      volunteers: []
    });

    await recordAudit(req.user, "VOLUNTEER_POST_CREATED", "volunteerNeed", created.needId, created.title);
    res.status(201).json({ ok: true, volunteerNeed: created.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function joinVolunteerNeed(req, res, next) {
  try {
    const doc = await VolunteerNeed.findOne({ needId: req.params.id });
    if (!doc) return res.status(404).json({ ok: false, error: "Volunteer post not found." });

    const volunteerName = String(req.body?.volunteerName || req.user?.name || "").trim();
    if (!volunteerName) {
      return res.status(400).json({ ok: false, error: "Volunteer name is required." });
    }

    if (!doc.volunteers.includes(volunteerName)) {
      doc.volunteers.push(volunteerName);
      await doc.save();
    }

    res.json({ ok: true, volunteerNeed: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function thankFundDonor(req, res, next) {
  try {
    const doc = await Fund.findOne({ fundId: req.params.id });
    if (!doc) return res.status(404).json({ ok: false, error: "Fund record not found." });

    if (req.user.role === "ngo" && req.user.ngoId && doc.ngoId !== req.user.ngoId) {
      return res.status(403).json({ ok: false, error: "Forbidden: this contribution belongs to another NGO." });
    }

    doc.ngoThanks = String(req.body?.ngoThanks || "").trim();
    await doc.save();
    res.json({ ok: true, fund: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, createVolunteerNeed, joinVolunteerNeed, thankFundDonor };
