const mongoose = require("mongoose");

const volunteerNeedSchema = new mongoose.Schema(
  {
    needId: { type: String, required: true, unique: true, index: true },
    ngoId: { type: String, required: true, index: true },
    ngoName: { type: String, required: true },
    type: { type: String, enum: ["volunteer", "urgent_supply"], default: "volunteer" },
    title: { type: String, required: true },
    area: { type: String, required: true },
    schedule: { type: String, required: true },
    description: { type: String, default: "" },
    volunteers: { type: [String], default: [] }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.needId;
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("VolunteerNeed", volunteerNeedSchema);
