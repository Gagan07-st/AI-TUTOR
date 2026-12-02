const express = require("express");
const Chat = require("../models/Chat");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", authMiddleware, async (req, res) => {
  try {
    const { subject, message, answer, chatId, aiType } = req.body;

    if (typeof subject !== "string" || !subject.trim() ||
        typeof message !== "string" || !message.trim() ||
        typeof answer !== "string" || !answer.trim()) {
      return res.status(400).json({ message: "Subject, question, and answer are required." });
    }

    let chat;
    const userMessage = { role: "user", type: "question", text: message.trim() };
    const aiMessage = {
      role: "ai",
      type: ["answer", "hint", "regenerate"].includes(aiType) ? aiType : "answer",
      text: answer.trim(),
    };

    if (chatId) {
      chat = await Chat.findOne({ _id: chatId, user: req.userId });
      if (!chat) return res.status(404).json({ message: "Chat not found." });
      chat.messages.push(userMessage, aiMessage);
      await chat.save();
    } else {
      const title = message.trim().length > 48
        ? `${message.trim().slice(0, 48)}...`
        : message.trim();

      chat = await Chat.create({
        user: req.userId,
        title,
        subject: subject.trim(),
        messages: [userMessage, aiMessage],
      });
    }

    return res.status(201).json({ chat });
  } catch (error) {
    console.error("Save chat error:", error);
    return res.status(500).json({ message: "Failed to save chat." });
  }
});

router.get("/", authMiddleware, async (req, res) => {
  try {
    const chats = await Chat.find({ user: req.userId }).sort({ updatedAt: -1 });
    return res.json({ chats });
  } catch (error) {
    console.error("Fetch chats error:", error);
    return res.status(500).json({ message: "Failed to fetch chats." });
  }
});

router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const chat = await Chat.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!chat) return res.status(404).json({ message: "Chat not found." });
    return res.json({ message: "Chat deleted successfully." });
  } catch (error) {
    console.error("Delete chat error:", error);
    return res.status(500).json({ message: "Failed to delete chat." });
  }
});

module.exports = router;
