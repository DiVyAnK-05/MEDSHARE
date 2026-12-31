const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema(
  {
    medId: { type: String, required: true, unique: true, index: true },
    donationType: { type: String, enum: ["medicine", "essentials"], default: "medicine" },
    donorUserId: { type: String, required: true, index: true },
    donorName: { type: String, required: true },
    donorType: { type: String, default: "Household Donor" },
    ngoId: { type: String, default: "ngo_pehchaan", index: true },
    ngoName: { type: String, default: "Pehchaan (Ghaziabad)" },
    approvedByNgoId: { type: String, default: "" },
    approvedByNgoName: { type: String, default: "" },
    hubId: { type: String, default: "hub_kiet_gate" },
    area: { type: String, default: "KIET Ghaziabad" },
    name: { type: String, required: true, trim: true },
    salt: { type: String, default: "" },
    brand: { type: String, default: "" },
    category: { type: String, default: "First Aid & OTC" },
    quantity: { type: String, default: "1 Pack" },
    batchNumber: { type: String, default: "" },
    expiry: { type: String, default: "N/A", index: true },
    lat: { type: Number, default: 28.7529 },
    lng: { type: Number, default: 77.4988 },
    isHighValue: { type: Boolean, default: false },
    isCriticalDisease: { type: Boolean, default: false },
    pricingMode: { type: String, enum: ["free", "subsidized"], default: "free" },
    priceAmount: { type: Number, default: 0 },
    handoverMode: { type: String, default: "dropoff" },
    pickupWindow: { type: String, default: "Flexible Today" },
    conditionNotes: { type: String, default: "" },
    frontImg: { type: String, default: "images/sample-med-front.svg" },
    expiryImg: { type: String, default: "images/sample-med-expiry.svg" },
    assignedEmployee: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending_ngo", "approved", "rejected", "reserved", "delivered", "recalled"],
      default: "pending_ngo",
      index: true
    },
    pharmacistChecklist: { type: mongoose.Schema.Types.Mixed, default: null },
    aiReport: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAtStr: { type: String, default: "" }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.medId;
        ret.createdAt = ret.createdAtStr || (ret.createdAt ? new Date(ret.createdAt).toISOString().slice(0, 10) : "");
        delete ret._id;
        delete ret.__v;
        delete ret.createdAtStr;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Medicine", medicineSchema);
