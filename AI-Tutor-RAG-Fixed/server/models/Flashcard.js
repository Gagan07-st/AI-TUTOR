const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  front: { type: String, required: true, maxlength: 500 },
  back: { type: String, required: true, maxlength: 1500 },
  source: { type: String, default: "Study notes" },
}, { timestamps: true });

module.exports = mongoose.model("Flashcard", schema);
