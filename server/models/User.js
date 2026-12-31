const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: "+91 98XXX XXXXX", trim: true },
    area: { type: String, default: "KIET Ghaziabad", trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["donor", "receiver", "ngo", "admin"], default: "donor", index: true },
    ngoId: { type: String, default: "", index: true },
    donorType: { type: String, default: "Household Donor" },
    badge: { type: String, default: "Registered User" },
    verified: { type: Boolean, default: true },
    status: { type: String, enum: ["active", "pending", "suspended"], default: "active", index: true },
    consentGiven: { type: Boolean, default: true },
    consentAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.userId;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("User", userSchema);
