const mongoose = require("mongoose");

const ticketSchema = new mongoose.Schema(
  {
    ticketId: { type: String, required: true, unique: true, index: true },
    fromUserId: { type: String, default: "guest" },
    fromName: { type: String, required: true },
    fromRole: { type: String, default: "visitor" },
    targetRole: { type: String, enum: ["ngo", "admin"], default: "admin" },
    ngoId: { type: String, default: "", index: true },
    ngoName: { type: String, default: "" },
    medName: { type: String, default: "" },
    category: { type: String, default: "general_help" },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ["open", "in_review", "resolved"], default: "open", index: true },
    reply: { type: String, default: "" },
    repliedBy: { type: String, default: "" },
    createdAtStr: { type: String, default: () => new Date().toISOString().slice(0, 16).replace("T", " ") }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.ticketId;
        ret.createdAt = ret.createdAtStr;
        delete ret._id;
        delete ret.__v;
        delete ret.createdAtStr;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Ticket", ticketSchema);
