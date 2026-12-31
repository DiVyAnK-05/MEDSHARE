const mongoose = require("mongoose");

const ngoSchema = new mongoose.Schema(
  {
    ngoId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    focus: { type: String, default: "" },
    role: { type: String, default: "Partner NGO" },
    area: { type: String, default: "Ghaziabad" },
    employees: { type: [String], default: [] },
    verifiedCount: { type: Number, default: 0 },
    deliveredMonthly: { type: Number, default: 0 },
    onTimeRate: { type: Number, default: 100 },
    weeklyLogins: { type: Number, default: 0 },
    lastActive: { type: String, default: "" },
    pitchNote: { type: String, default: "" },
    darpanId: { type: String, default: "" },
    pharmacistName: { type: String, default: "" },
    pharmacistRegNo: { type: String, default: "" },
    drugLicenseNo: { type: String, default: "" },
    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    lat: { type: Number, default: 28.7529 },
    lng: { type: Number, default: 77.4988 },
    approvalStatus: { type: String, enum: ["approved", "pending", "suspended"], default: "approved", index: true }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.ngoId;
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Ngo", ngoSchema);
