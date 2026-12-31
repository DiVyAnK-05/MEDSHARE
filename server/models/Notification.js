const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    notifId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, default: "", index: true },
    ngoId: { type: String, default: "", index: true },
    role: { type: String, default: "all", index: true },
    channel: { type: String, enum: ["in_app", "push", "sms", "email", "recall"], default: "in_app" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    phone: { type: String, default: "" },
    deliveryStatus: { type: String, default: "sent" },
    read: { type: Boolean, default: false },
    createdAtStr: { type: String, default: () => new Date().toISOString().slice(0, 16).replace("T", " ") }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.notifId;
        ret.createdAt = ret.createdAtStr;
        delete ret._id;
        delete ret.__v;
        delete ret.createdAtStr;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Notification", notificationSchema);
