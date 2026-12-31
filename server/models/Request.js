const mongoose = require("mongoose");

const requestSchema = new mongoose.Schema(
  {
    reqId: { type: String, required: true, unique: true, index: true },
    medId: { type: String, required: true, index: true },
    medName: { type: String, required: true },
    donorName: { type: String, default: "" },
    receiverId: { type: String, required: true, index: true },
    receiverName: { type: String, required: true },
    receiverPhone: { type: String, default: "" },
    receiverArea: { type: String, default: "" },
    ngoId: { type: String, required: true, index: true },
    ngoName: { type: String, required: true },
    deliveryMode: { type: String, enum: ["ngo_delivery", "self_pickup"], default: "ngo_delivery" },
    timeSlot: { type: String, required: true },
    note: { type: String, default: "" },
    status: {
      type: String,
      enum: ["scheduled", "in_transit", "delivered", "cancelled"],
      default: "scheduled",
      index: true
    },
    onTime: { type: Boolean, default: null },
    assignedEmployee: { type: String, default: "" },
    prescriptionImg: { type: String, default: "" },
    handoverOtp: { type: String, default: "" },
    otpVerified: { type: Boolean, default: false },
    createdAtIso: { type: String, default: () => new Date().toISOString() }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.reqId;
        ret.createdAt = ret.createdAtIso || ret.createdAt;
        delete ret._id;
        delete ret.__v;
        delete ret.createdAtIso;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Request", requestSchema);
