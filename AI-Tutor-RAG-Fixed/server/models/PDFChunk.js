
const mongoose = require("mongoose");

const pdfChunkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    fileId: {
      type: String,
      required: true,
    },

    originalName: {
      type: String,
      required: true,
    },

    pageNumber: {
      type: Number,
      required: true,
    },

    chunkIndex: {
      type: Number,
      required: true,
    },

    text: {
      type: String,
      required: true,
    },

    embedding: {
      type: [Number],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

pdfChunkSchema.index({ userId: 1, fileId: 1 });

module.exports = mongoose.model("PDFChunk", pdfChunkSchema);
