
let aiPromise = null;

const MODEL_NAME = "gemini-embedding-001";
const DIMENSIONS = 768;

const getAI = async () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing from .env");
  }

  if (!aiPromise) {
    aiPromise = import("@google/genai").then(
      ({ GoogleGenAI }) =>
        new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
        })
    );
  }

  return aiPromise;
};

const generateEmbedding = async (
  text,
  taskType = "RETRIEVAL_DOCUMENT"
) => {
  if (!text || typeof text !== "string") {
    throw new Error("Valid text is required.");
  }

  const ai = await getAI();

  const result = await ai.models.embedContent({
    model: MODEL_NAME,
    contents: text,
    config: {
      taskType,
      outputDimensionality: DIMENSIONS,
    },
  });

  const embedding = result.embeddings?.[0]?.values;

  if (!embedding || embedding.length !== DIMENSIONS) {
    throw new Error("Invalid embedding returned by Gemini.");
  }

  return embedding;
};

module.exports = { generateEmbedding };