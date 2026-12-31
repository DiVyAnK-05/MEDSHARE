const mongoose = require("mongoose");

const aiLogSchema = new mongoose.Schema(
  {
    logId: { type: String, required: true, unique: true, index: true },
    medName: { type: String, default: "Unnamed Upload" },
    result: { type: String, enum: ["PASSED", "BLOCKED"], required: true },
    confidence: { type: Number, default: 0 },
    reason: { type: String, default: "" },
    time: { type: String, default: () => new Date().toISOString().slice(0, 16).replace("T", " ") }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.logId;
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("AiLog", aiLogSchema);
