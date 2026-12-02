
const mongoose = require("mongoose");
const PDFChunk = require("../models/PDFChunk");
const { generateEmbedding } = require("./embedding");

const searchPDFChunks = async (question, userId, fileId) => {
  try {
    if (!question || !userId || !fileId) {
      throw new Error("Question, userId and fileId are required.");
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      throw new Error("Invalid user ID.");
    }

    // Convert the student's question into a Gemini embedding.
    const queryEmbedding = await generateEmbedding(
      question,
      "RETRIEVAL_QUERY"
    );

    // Search MongoDB Atlas for similar PDF chunks.
    const results = await PDFChunk.aggregate([
      {
        $vectorSearch: {
          index: "pdf_vector_index",
          path: "embedding",
          queryVector: queryEmbedding,
          numCandidates: 100,
          limit: 5,
          filter: {
            userId: new mongoose.Types.ObjectId(userId),
            fileId: fileId,
          },
        },
      },
      {
        $project: {
          _id: 1,
          text: 1,
          pageNumber: 1,
          chunkIndex: 1,
          fileId: 1,
          score: { $meta: "vectorSearchScore" },
        },
      },
    ]);

    return results;
  } catch (error) {
    console.error("Vector search error:", error.message);
    throw error;
  }
};

module.exports = { searchPDFChunks };
