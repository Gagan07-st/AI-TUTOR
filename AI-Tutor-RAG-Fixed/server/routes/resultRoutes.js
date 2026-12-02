const express = require("express");
const QuizResult = require("../models/QuizResult");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", authMiddleware, async (req, res) => {
  try {
    const { subject, level, score, totalQuestions } = req.body;

    if (typeof subject !== "string" || !subject.trim() ||
        typeof level !== "string" || !level.trim() ||
        !Number.isInteger(score) || !Number.isInteger(totalQuestions) ||
        totalQuestions < 1 || score < 0 || score > totalQuestions) {
      return res.status(400).json({ message: "Please provide a valid quiz result." });
    }

    const result = await QuizResult.create({
      user: req.userId,
      subject: subject.trim(),
      level: level.trim(),
      score,
      totalQuestions,
    });

    return res.status(201).json({ message: "Quiz result saved", result });
  } catch (error) {
    console.error("Save quiz result error:", error);
    return res.status(500).json({ message: "Failed to save quiz result." });
  }
});

router.get("/", authMiddleware, async (req, res) => {
  try {
    const results = await QuizResult.find({ user: req.userId }).sort({ createdAt: -1 });
    return res.json({ results });
  } catch (error) {
    console.error("Fetch quiz results error:", error);
    return res.status(500).json({ message: "Failed to fetch quiz results." });
  }
});

module.exports = router;
