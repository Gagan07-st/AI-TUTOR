const express = require("express");
const Groq = require("groq-sdk");
const authMiddleware = require("../middleware/authMiddleware");
const QuizResult = require("../models/QuizResult");

const router = express.Router();

if (!process.env.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY is missing from server/.env");
}

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

router.post("/generate", authMiddleware, async (req, res) => {
  try {
    const { subject, level, topic = "", notes = "" } = req.body;

    if (!subject || typeof subject !== "string") {
      return res.status(400).json({
        message: "Subject is required",
      });
    }

    if (typeof topic !== "string" || topic.length > 120 || typeof notes !== "string" || notes.length > 6000) {
      return res.status(400).json({ message: "Topic or notes are too long." });
    }

    let effectiveLevel = level || "beginner";
    if (effectiveLevel === "adaptive") {
      const recentResults = await QuizResult.find({ user: req.userId, subject })
        .sort({ createdAt: -1 }).limit(3);
      if (recentResults.length) {
        const score = recentResults.reduce((sum, result) => sum + (result.totalQuestions ? result.score / result.totalQuestions : 0), 0) / recentResults.length;
        effectiveLevel = score < 0.5 ? "beginner" : score < 0.8 ? "intermediate" : "advanced";
      } else {
        effectiveLevel = "beginner";
      }
    }

    const response = await client.chat.completions.create({
      model: "openai/gpt-oss-20b",
      messages: [
        {
          role: "system",
          content: `
You are an AI Tutor quiz generator.

Generate exactly 5 multiple-choice questions.

Subject: ${subject}
Difficulty: ${effectiveLevel}
Focus topic: ${topic || "broad coverage"}

Return ONLY valid JSON in this format:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": 0,
      "explanation": "Simple explanation"
    }
  ]
}

Rules:
- Each question must have exactly 4 options.
- The answer must be an integer from 0 to 3.
- The answer index must point to the correct option.
- Questions must match the subject and difficulty.
- If study notes are provided, base questions on those notes and do not invent details beyond them.
- Do not include Markdown fences or text outside the JSON.
`,
        },
        {
          role: "user",
          content: `Generate a ${effectiveLevel} quiz about ${subject}${topic ? `, focused on ${topic}` : ""}.${notes.trim() ? ` Use these study notes as the source:\n${notes.trim()}` : ""}`,
        },
      ],
      temperature: 0.3,
      max_completion_tokens: 2500,
    });

    const content = response.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("Groq returned an empty response");
    }

    // Remove Markdown fences if the model adds them
    const cleaned = content
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const quiz = JSON.parse(cleaned);

    // Validate quiz structure
    if (
      !Array.isArray(quiz.questions) ||
      quiz.questions.length !== 5
    ) {
      throw new Error("Invalid quiz format returned by AI");
    }

    for (const q of quiz.questions) {
      if (
        typeof q.question !== "string" ||
        !Array.isArray(q.options) ||
        q.options.length !== 4 ||
        !Number.isInteger(q.answer) ||
        q.answer < 0 ||
        q.answer > 3 ||
        typeof q.explanation !== "string"
      ) {
        throw new Error("AI returned an invalid question");
      }
    }

    return res.json({ ...quiz, effectiveLevel });
  } catch (error) {
    console.error(
      "Quiz generation error:",
      error.status || "",
      error.message
    );

    return res.status(
      error.status === 429 ? 429 : 500
    ).json({
      message:
        error.status === 429
          ? "AI usage limit reached. Please try again later."
          : "Quiz generation failed",
    });
  }
});

module.exports = router;
