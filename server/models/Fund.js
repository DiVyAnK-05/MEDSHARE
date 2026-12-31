const mongoose = require("mongoose");

const fundSchema = new mongoose.Schema(
  {
    fundId: { type: String, required: true, unique: true, index: true },
    donorUserId: { type: String, default: "" },
    donorName: { type: String, required: true },
    cause: { type: String, required: true },
    ngoId: { type: String, required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    message: { type: String, default: "" },
    ngoThanks: { type: String, default: "" },
    paymentRef: { type: String, default: "" },
    status: { type: String, default: "confirmed" },
    date: { type: String, default: () => new Date().toISOString().slice(0, 10) }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.fundId;
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Fund", fundSchema);
