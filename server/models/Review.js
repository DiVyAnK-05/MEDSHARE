const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    reviewId: { type: String, required: true, unique: true, index: true },
    author: { type: String, required: true },
    authorUserId: { type: String, default: "" },
    role: { type: String, default: "Community Member" },
    ngo: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    text: { type: String, required: true },
    date: { type: String, default: () => new Date().toISOString().slice(0, 10) }
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        ret.id = ret.reviewId;
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model("Review", reviewSchema);
