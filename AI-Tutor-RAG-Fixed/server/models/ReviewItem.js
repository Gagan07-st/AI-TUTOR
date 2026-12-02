const mongoose = require("mongoose");

const reviewItemSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  subject: { type: String, required: true },
  question: { type: String, required: true },
  answer: { type: String, required: true },
  explanation: { type: String, default: "" },
  intervalDays: { type: Number, default: 0 },
  repetitions: { type: Number, default: 0 },
  dueAt: { type: Date, default: Date.now, index: true },
  lastReviewedAt: { type: Date, default: null },
}, { timestamps: true });

reviewItemSchema.index({ user: 1, question: 1 }, { unique: true });

module.exports = mongoose.model("ReviewItem", reviewItemSchema);
