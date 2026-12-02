const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      trim: true,
      default: "New conversation",
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    messages: [
      {
        role: { type: String, enum: ["user", "ai"], required: true },
        type: { type: String, enum: ["question", "answer", "hint", "regenerate"], default: "answer" },
        text: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Chat", chatSchema);
