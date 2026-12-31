const bcrypt = require("bcryptjs");
const Ngo = require("../models/Ngo");
const User = require("../models/User");
const VolunteerNeed = require("../models/VolunteerNeed");
const Fund = require("../models/Fund");
const { recordAudit } = require("../utils/safety");
const { dispatchNotification } = require("../utils/notify");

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

async function applyPartner(req, res, next) {
  try {
    const {
      name,
      darpanId,
      pharmacistName,
      pharmacistRegNo,
      drugLicenseNo,
      area,
      focus,
      contactEmail,
      contactPhone,
      password
    } = req.body || {};

    if (!name || !contactEmail || !password || String(password).length < 4) {
      return res.status(400).json({ ok: false, error: "NGO name, email, and password (4+ chars) are required." });
    }

    const cleanEmail = String(contactEmail).trim().toLowerCase();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ ok: false, error: "An account with this contact email already exists." });
    }

    const ngoId = "ngo_" + Date.now();
    const createdNgo = await Ngo.create({
      ngoId,
      name: String(name).trim(),
      focus: String(focus || "Community Healthcare & Medicine Access").trim(),
      role: "Applicant Partner NGO",
      area: String(area || "Ghaziabad NCR").trim(),
      employees: [pharmacistName ? `${pharmacistName} (Registered Pharmacist)` : "Lead Coordinator"],
      darpanId: String(darpanId || "").trim(),
      pharmacistName: String(pharmacistName || "").trim(),
      pharmacistRegNo: String(pharmacistRegNo || "").trim(),
      drugLicenseNo: String(drugLicenseNo || "").trim(),
      contactEmail: cleanEmail,
      contactPhone: String(contactPhone || "").trim(),
      approvalStatus: "pending"
    });

    const passwordHash = await bcrypt.hash(String(password), 10);
    await User.create({
      userId: "u_" + ngoId,
      role: "ngo",
      ngoId,
      name: createdNgo.name,
      email: cleanEmail,
      phone: createdNgo.contactPhone || "+91 98XXX XXXXX",
      area: createdNgo.area,
      passwordHash,
      badge: "Pending Admin Verification",
      status: "pending"
    });

    await dispatchNotification({
      role: "admin",
      channel: "push",
      title: "New NGO Partner Application",
      message: `${createdNgo.name} (Darpan: ${createdNgo.darpanId || "N/A"}, Pharmacist: ${createdNgo.pharmacistRegNo || "Pending"}) awaits Admin approval.`,
      url: "/dashboard.html"
    });

    await recordAudit({ userId: cleanEmail, role: "ngo_applicant" }, "NGO_APPLIED", "ngo", ngoId, createdNgo.name);
    res.status(201).json({
      ok: true,
      ngo: createdNgo.toJSON(),
      message: "Application submitted! Admin Divyank will verify your pharmacist & NGO details before login activates."
    });
  } catch (err) {
    next(err);
  }
}

async function addStaffRunner(req, res, next) {
  try {
    const { staffName } = req.body || {};
    if (!staffName || String(staffName).trim().length < 2) {
      return res.status(400).json({ ok: false, error: "Staff or runner name is required." });
    }
    const ngoId = req.user.ngoId;
    if (!ngoId) return res.status(400).json({ ok: false, error: "No NGO ID tied to account." });

    const updated = await Ngo.findOneAndUpdate(
      { ngoId },
      { $addToSet: { employees: String(staffName).trim() } },
      { new: true }
    );
    res.json({ ok: true, ngo: updated?.toJSON() });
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

module.exports = { list, applyPartner, addStaffRunner, createVolunteerNeed, joinVolunteerNeed, thankFundDonor };
