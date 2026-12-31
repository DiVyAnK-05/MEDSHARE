const Medicine = require("../models/Medicine");
const Request = require("../models/Request");
const Ngo = require("../models/Ngo");
const { resolveMedicineNgo, recordAudit } = require("../utils/safety");
const { dispatchNotification } = require("../utils/notify");

async function list(req, res, next) {
  try {
    let query = {};
    if (req.user.role === "receiver") query.receiverId = req.user.userId;
    else if (req.user.role === "ngo" && req.user.ngoId) query.ngoId = req.user.ngoId;
    else if (req.user.role === "donor") {
      const myMeds = await Medicine.find({ donorUserId: req.user.userId }).select("medId");
      query.medId = { $in: myMeds.map((m) => m.medId) };
    }
    const docs = await Request.find(query).sort({ createdAt: -1 });
    res.json({ ok: true, requests: docs.map((d) => d.toJSON()) });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const payload = req.body || {};
    if (!payload.medId || !payload.timeSlot) {
      return res.status(400).json({ ok: false, error: "Medicine ID and time slot are required." });
    }

    const med = await Medicine.findOneAndUpdate(
      { medId: payload.medId, status: "approved" },
      { $set: { status: "reserved" } },
      { new: true }
    );
    if (!med) {
      return res.status(409).json({
        ok: false,
        error: "Sorry — this item has already been reserved or is not currently available."
      });
    }

    const ngos = await Ngo.find({});
    const resolvedNgo = resolveMedicineNgo(med.toJSON(), ngos);
    const handoverOtp = String(Math.floor(1000 + Math.random() * 9000));

    const reqId = payload.id || "req_" + Date.now();
    const created = await Request.create({
      reqId,
      medId: med.medId,
      medName: med.name,
      donorName: med.donorName,
      receiverId: req.user.userId,
      receiverName: String(payload.receiverName || req.user.name).trim(),
      receiverPhone: String(payload.receiverPhone || req.user.phone || "").trim(),
      receiverArea: String(payload.receiverArea || req.user.area || "").trim(),
      ngoId: resolvedNgo.id,
      ngoName: resolvedNgo.name,
      deliveryMode: payload.deliveryMode === "self_pickup" ? "self_pickup" : "ngo_delivery",
      timeSlot: String(payload.timeSlot).trim(),
      note: String(payload.note || "").trim(),
      prescriptionImg: payload.prescriptionImg || "",
      handoverOtp,
      otpVerified: false,
      status: "scheduled",
      onTime: null,
      assignedEmployee: med.assignedEmployee || "",
      createdAtIso: new Date().toISOString()
    });

    await Promise.all([
      dispatchNotification({
        userId: req.user.userId,
        role: "receiver",
        channel: "sms",
        phone: created.receiverPhone,
        email: req.user.email,
        title: `Booking Confirmed • OTP ${handoverOtp}`,
        message: `${med.name} booked with ${resolvedNgo.name} for ${created.timeSlot}. Share Handover OTP ${handoverOtp} with the runner.`,
        url: "/dashboard.html"
      }),
      dispatchNotification({
        ngoId: resolvedNgo.id,
        role: "ngo",
        channel: "push",
        title: "New Receiver Time-Slot Order",
        message: `${created.receiverName} booked ${med.name} (${created.timeSlot}). Verify OTP at handover.`,
        url: "/dashboard.html"
      })
    ]);

    await recordAudit(req.user, "REQUEST_CREATED", "request", reqId, `${med.name} routed to ${resolvedNgo.name}`);
    res.status(201).json({ ok: true, request: created.toJSON() });
  } catch (err) {
    next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const doc = await Request.findOne({ reqId: req.params.id });
    if (!doc) return res.status(404).json({ ok: false, error: "Request not found." });

    if (req.user.role === "ngo" && req.user.ngoId && doc.ngoId !== req.user.ngoId) {
      return res.status(403).json({ ok: false, error: "Forbidden: this order belongs to another NGO." });
    }

    const { status, assignedEmployee, onTime, otpAttempt } = req.body || {};
    const prevStatus = doc.status;

    if (status === "delivered" && otpAttempt !== undefined && String(otpAttempt).trim() !== "") {
      if (doc.handoverOtp && String(otpAttempt).trim() !== doc.handoverOtp) {
        return res.status(400).json({ ok: false, error: "Incorrect 4-digit Handover OTP from receiver." });
      }
      doc.otpVerified = true;
    }

    if (status) doc.status = status;
    if (assignedEmployee !== undefined) doc.assignedEmployee = assignedEmployee;
    if (onTime !== undefined) doc.onTime = onTime;
    await doc.save();

    if (status === "delivered" && prevStatus !== "delivered") {
      await Medicine.updateOne({ medId: doc.medId }, { $set: { status: "delivered" } });
      await Ngo.updateOne({ ngoId: doc.ngoId }, { $inc: { deliveredMonthly: 1 } });

      await dispatchNotification({
        userId: doc.receiverId,
        role: "receiver",
        channel: "sms",
        phone: doc.receiverPhone,
        title: `Delivered: ${doc.medName}`,
        message: `${doc.ngoName} marked your order delivered (${doc.onTime ? "On Time" : "Completed"}). Please leave feedback!`,
        url: "/dashboard.html"
      });
    } else if (assignedEmployee && status !== "delivered") {
      await dispatchNotification({
        userId: doc.receiverId,
        role: "receiver",
        channel: "sms",
        phone: doc.receiverPhone,
        title: `Runner Assigned: ${assignedEmployee}`,
        message: `${assignedEmployee} from ${doc.ngoName} will arrive during ${doc.timeSlot}. Keep OTP ${doc.handoverOtp} ready.`,
        url: "/dashboard.html"
      });
    }

    await recordAudit(req.user, "REQUEST_UPDATED", "request", doc.reqId, `status=${doc.status}, otpVerified=${doc.otpVerified}`);
    res.json({ ok: true, request: doc.toJSON() });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, create, updateStatus };
