const express = require("express");
const mongoose = require("mongoose");
const ReviewItem = require("../models/ReviewItem");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/", authMiddleware, async (req, res) => {
  try {
    const now = new Date();
    const [items, dueCount] = await Promise.all([
      ReviewItem.find({ user: req.userId, dueAt: { $lte: now } }).sort({ dueAt: 1 }).limit(20),
      ReviewItem.countDocuments({ user: req.userId, dueAt: { $lte: now } }),
    ]);
    return res.json({ items, dueCount });
  } catch (error) {
    console.error("Load spaced reviews error:", error);
    return res.status(500).json({ message: "Failed to load review cards." });
  }
});

router.post("/missed", authMiddleware, async (req, res) => {
  try {
    const { subject, items } = req.body;
    if (typeof subject !== "string" || !subject.trim() || !Array.isArray(items) || items.length > 5) {
      return res.status(400).json({ message: "Please provide valid missed quiz questions." });
    }
    const operations = [];
    for (const item of items) {
      if (!item || typeof item.question !== "string" || !item.question.trim() || item.question.length > 800 || typeof item.answer !== "string" || !item.answer.trim() || item.answer.length > 500) continue;
      operations.push({
        updateOne: {
          filter: { user: req.userId, question: item.question.trim() },
          update: { $set: { subject: subject.trim(), question: item.question.trim(), answer: item.answer.trim(), explanation: typeof item.explanation === "string" ? item.explanation.slice(0, 300) : "", dueAt: new Date(), intervalDays: 0, repetitions: 0 } },
          upsert: true,
        },
      });
    }
    if (operations.length) await ReviewItem.bulkWrite(operations, { ordered: false });
    return res.status(201).json({ message: "Missed questions added to review.", added: operations.length });
  } catch (error) {
    console.error("Save missed questions error:", error);
    return res.status(500).json({ message: "Failed to save missed questions for review." });
  }
});

router.post("/:id/answer", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body.correct !== "boolean") {
      return res.status(400).json({ message: "Please provide a valid review answer." });
    }
    const item = await ReviewItem.findOne({ _id: req.params.id, user: req.userId });
    if (!item) return res.status(404).json({ message: "Review card not found." });

    item.lastReviewedAt = new Date();
    if (req.body.correct) {
      item.intervalDays = item.repetitions === 0 ? 1 : item.repetitions === 1 ? 3 : Math.min(60, Math.round(item.intervalDays * 2));
      item.repetitions += 1;
    } else {
      item.intervalDays = 1;
      item.repetitions = 0;
    }
    item.dueAt = new Date(Date.now() + item.intervalDays * 24 * 60 * 60 * 1000);
    await item.save();
    return res.json({ item, nextReviewInDays: item.intervalDays });
  } catch (error) {
    console.error("Update spaced review error:", error);
    return res.status(500).json({ message: "Failed to schedule the next review." });
  }
});

module.exports = router;
