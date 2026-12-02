
require("dotenv").config();

const { generateEmbedding } = require("./utils/embedding");

async function testEmbedding() {
  try {
    const text = "Machine learning helps computers learn from data.";

    const vector = await generateEmbedding(text);

    console.log("Embedding generated successfully!");
    console.log("Vector dimensions:", vector.length);
    console.log("First 5 values:", vector.slice(0, 5));
  } catch (error) {
    console.error("Embedding error:", error.message);
  }
}

testEmbedding();