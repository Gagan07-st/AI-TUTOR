const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  reminderEnabled: { type: Boolean, default: false },
  reminderTime: { type: String, default: "18:00" },
  shareToken: { type: String, default: "", index: true },
}, { timestamps: true });

module.exports = mongoose.model("StudyProfile", schema);
