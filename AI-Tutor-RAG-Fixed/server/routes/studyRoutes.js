const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const authMiddleware = require("../middleware/authMiddleware");
const StudyProfile = require("../models/StudyProfile");
const StudyActivity = require("../models/StudyActivity");
const LearningGoal = require("../models/LearningGoal");
const QuizResult = require("../models/QuizResult");
const User = require("../models/User");

const router = express.Router();
const dateKey = (date) => date.toISOString().slice(0, 10);

router.get("/dashboard", authMiddleware, async (req, res) => {
  try {
    const [profile, days, goals] = await Promise.all([
      StudyProfile.findOne({ user: req.userId }),
      StudyActivity.find({ user: req.userId }).sort({ dayKey: -1 }).limit(400).select("dayKey -_id"),
      LearningGoal.find({ user: req.userId }).sort({ targetDate: 1 }),
    ]);
    const keys = new Set(days.map((day) => day.dayKey));
    const today = /^\d{4}-\d{2}-\d{2}$/.test(req.query.today || "") ? req.query.today : dateKey(new Date());
    const start = new Date(`${keys.has(today) ? today : dateKey(new Date(Date.now() - 86400000))}T00:00:00.000Z`);
    let streak = 0;
    for (let index = 0; index < 400; index += 1) {
      const key = dateKey(new Date(start.getTime() - index * 86400000));
      if (!keys.has(key)) break;
      streak += 1;
    }
    return res.json({ reminderEnabled: profile?.reminderEnabled || false, reminderTime: profile?.reminderTime || "18:00", shareToken: profile?.shareToken || "", streak, activeToday: keys.has(today), goals });
  } catch (error) {
    console.error("Load study dashboard error:", error);
    return res.status(500).json({ message: "Failed to load study settings." });
  }
});

router.post("/activity", authMiddleware, async (req, res) => {
  try {
    const dayKey = typeof req.body.dayKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(req.body.dayKey) ? req.body.dayKey : dateKey(new Date());
    await StudyActivity.updateOne({ user: req.userId, dayKey }, { $setOnInsert: { user: req.userId, dayKey } }, { upsert: true });
    return res.json({ message: "Study activity recorded." });
  } catch (error) {
    console.error("Record study activity error:", error);
    return res.status(500).json({ message: "Failed to record study activity." });
  }
});

router.put("/reminder", authMiddleware, async (req, res) => {
  try {
    const { enabled, time } = req.body;
    if (typeof enabled !== "boolean" || typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return res.status(400).json({ message: "Choose a valid reminder time." });
    const profile = await StudyProfile.findOneAndUpdate({ user: req.userId }, { $set: { reminderEnabled: enabled, reminderTime: time }, $setOnInsert: { user: req.userId } }, { upsert: true, new: true });
    return res.json({ reminderEnabled: profile.reminderEnabled, reminderTime: profile.reminderTime });
  } catch (error) {
    console.error("Update reminder error:", error);
    return res.status(500).json({ message: "Failed to update reminder." });
  }
});

router.post("/goals", authMiddleware, async (req, res) => {
  try {
    const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
    const targetDate = new Date(req.body.targetDate);
    if (!title || title.length > 120 || Number.isNaN(targetDate.getTime())) return res.status(400).json({ message: "Add a goal and a valid target date." });
    const goal = await LearningGoal.create({ user: req.userId, title, targetDate });
    return res.status(201).json({ goal });
  } catch (error) {
    console.error("Create learning goal error:", error);
    return res.status(500).json({ message: "Failed to create goal." });
  }
});

router.patch("/goals/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || typeof req.body.completed !== "boolean") return res.status(400).json({ message: "Invalid goal update." });
    const goal = await LearningGoal.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: { completed: req.body.completed } }, { new: true });
    if (!goal) return res.status(404).json({ message: "Goal not found." });
    return res.json({ goal });
  } catch (error) {
    console.error("Update learning goal error:", error);
    return res.status(500).json({ message: "Failed to update goal." });
  }
});

router.delete("/goals/:id", authMiddleware, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid goal." });
    await LearningGoal.deleteOne({ _id: req.params.id, user: req.userId });
    return res.json({ message: "Goal removed." });
  } catch (error) {
    console.error("Delete learning goal error:", error);
    return res.status(500).json({ message: "Failed to remove goal." });
  }
});

router.post("/share", authMiddleware, async (req, res) => {
  try {
    const profile = await StudyProfile.findOneAndUpdate({ user: req.userId }, { $set: { shareToken: crypto.randomBytes(24).toString("hex") }, $setOnInsert: { user: req.userId } }, { upsert: true, new: true });
    return res.json({ shareToken: profile.shareToken });
  } catch (error) {
    console.error("Create progress share error:", error);
    return res.status(500).json({ message: "Failed to create sharing link." });
  }
});

router.delete("/share", authMiddleware, async (req, res) => {
  try {
    await StudyProfile.updateOne({ user: req.userId }, { $set: { shareToken: "" } });
    return res.json({ message: "Sharing link revoked." });
  } catch (error) {
    console.error("Revoke progress share error:", error);
    return res.status(500).json({ message: "Failed to revoke sharing link." });
  }
});

router.get("/share/:token", async (req, res) => {
  try {
    const profile = await StudyProfile.findOne({ shareToken: req.params.token }).select("user");
    if (!profile) return res.status(404).json({ message: "This progress link is unavailable." });
    const user = await User.findById(profile.user).select("name");
    if (!user) return res.status(404).json({ message: "This progress link is unavailable." });
    const [results, goals] = await Promise.all([
      QuizResult.find({ user: profile.user }).sort({ createdAt: -1 }).limit(30).select("subject level score totalQuestions createdAt"),
      LearningGoal.find({ user: profile.user, completed: false }).sort({ targetDate: 1 }).select("title targetDate"),
    ]);
    return res.json({ name: user.name.split(" ")[0], results, goals });
  } catch (error) {
    console.error("Load shared progress error:", error);
    return res.status(500).json({ message: "Failed to load shared progress." });
  }
});

module.exports = router;
