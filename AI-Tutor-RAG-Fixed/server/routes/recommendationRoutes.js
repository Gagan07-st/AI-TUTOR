
const express = require("express");
const Groq = require("groq-sdk");

const QuizResult = require("../models/QuizResult");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

router.get("/", authMiddleware, async (req, res) => {
  try {
    const results = await QuizResult.find({
      user: req.userId,
    }).sort({ createdAt: -1 });

    if (results.length === 0) {
      return res.json({
        recommendation:
          "Complete your first quiz so I can understand your strengths and weaknesses.",
      });
    }

    const performance = results.slice(0, 12).map((result) => ({
      subject: result.subject,
      score: result.score,
      total: result.totalQuestions,
      date: result.createdAt,
    }));

    const bySubject = {};
    for (const result of results) {
      const item = bySubject[result.subject] || (bySubject[result.subject] = { score: 0, total: 0 });
      item.score += result.score;
      item.total += result.totalQuestions;
    }
    const subjects = Object.entries(bySubject).map(([subject, item]) => ({
      subject,
      percentage: item.total ? Math.round((item.score / item.total) * 100) : 0,
    })).sort((a, b) => b.percentage - a.percentage);
    const averageScore = performance.reduce((sum, item) => sum + item.score, 0) /
      Math.max(1, performance.reduce((sum, item) => sum + item.total, 0));

    const response = await client.chat.completions.create({
      model: "openai/gpt-oss-20b",

      messages: [
        {
          role: "system",
          content: `
You are an AI learning advisor.

Analyze the student's quiz performance.

Write a warm, specific recommendation using this exact structure:
NEXT FOCUS: one short action the student can take today.
WHY: explain the pattern in the results without judging the student.
3-DAY PLAN: three short, practical steps, one per day.
CHECK-IN: one question the student can answer to check understanding.

Keep the advice practical and easy to understand. Use the weakest subject as the main focus. If results are sparse, say so and suggest a short baseline quiz.
Do not make unsupported claims about the student.
`,
        },
        {
          role: "user",
          content: JSON.stringify(performance),
        },
      ],
      temperature: 0.7,
    });

    res.json({
      recommendation: response.choices[0]?.message?.content || "Review your lowest scoring subject with a short practice session, then take another quiz to check your progress.",
      subjects,
      averageScore: Math.round(averageScore * 100),
      strongestSubject: subjects[0] || null,
      focusSubject: subjects[subjects.length - 1] || null,
      quizCount: results.length,
    });

  } catch (error) {
    console.error("Recommendation Error:", error);

    res.status(500).json({
      message: "Failed to generate recommendation",
    });
  }
});

module.exports = router;
