const express = require("express");
const Groq = require("groq-sdk");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Check Groq API key
if (!process.env.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY is missing from server/.env");
}

// Initialize Groq
const ai = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

// Chat route
router.post("/chat", authMiddleware, async (req, res) => {
  try {
    const {
      message,
      level,
      subject,
      history = []
    } = req.body;

    if (!message || !message.trim()) {
      return res.status(400).json({
        message: "Question is required",
      });
    }

    if (message.length > 2000) {
      return res.status(400).json({
        message: "Question is too long",
      });
    }

    const conversation = history.map((msg) => ({
      role: msg.role === "ai" ? "assistant" : "user",
      content: msg.text,
    }));

    conversation.push({
      role: "user",
      content: message,
    });

    const systemPrompt = `
You are an AI Tutor.

Subject: ${subject || "general"}
Student level: ${level || "beginner"}

Remember the conversation context.

Rules:
- Answer the student's current question.
- Use previous messages when they are relevant.
- Beginner: use simple explanations.
- Intermediate: provide moderate technical detail.
- Advanced: provide deeper technical explanations.
- For programming questions, use examples when useful.
- Help the student understand instead of simply giving answers.
- Write a polished, natural tutoring response in Markdown: answer directly, then explain in clear paragraphs with short headings or bullets only when they improve readability.
- Keep punctuation and complete thoughts together. Never put a single character or punctuation mark on its own line. Avoid unnecessary repetition.
- Put multi-line code in fenced code blocks with an appropriate language tag; use inline code for short names and keywords.
- Use a short example or analogy when it clarifies the idea, then end with a concise takeaway when useful.
`;

    const response = await ai.chat.completions.create({
      model: "openai/gpt-oss-20b",
      messages: [
        { role: "system", content: systemPrompt },
        ...conversation
      ],
    });

    const answer = response.choices[0]?.message?.content || "No response received.";

    res.json({
      answer,
    });

  } catch (error) {
    console.error("Groq API Error:", error);

    res.status(500).json({
      message: error.message || "AI response failed",
    });
  }
});

module.exports = router;
