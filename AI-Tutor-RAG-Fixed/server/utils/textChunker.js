// Split PDF pages into smaller text chunks

const chunkText = (text, chunkSize = 1000, overlap = 150) => {

  // Store all generated chunks
  const chunks = [];

  // Preserve paragraph and line boundaries so context remains readable to the model.
  const cleanText = text
    .replace(/\r/g, "")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Starting position
  let start = 0;

  // Continue until all text is processed
  while (start < cleanText.length) {

    // Calculate ending position
    let end = Math.min(start + chunkSize, cleanText.length);
    if (end < cleanText.length) {
      const boundary = Math.max(
        cleanText.lastIndexOf("\n\n", end),
        cleanText.lastIndexOf(". ", end),
        cleanText.lastIndexOf(" ", end)
      );
      if (boundary > start + Math.floor(chunkSize * 0.6)) end = boundary + 1;
    }

    // Extract current chunk
    const chunk = cleanText.slice(start, end).trim();

    // Store non-empty chunks
    if (chunk.length > 0) {
      chunks.push(chunk);
    }

    // Move forward while keeping overlap
    if (end >= cleanText.length) break;
    start = Math.max(start + 1, end - overlap);
    const nextParagraph = cleanText.indexOf("\n\n", start);
    if (nextParagraph !== -1 && nextParagraph < end) start = nextParagraph + 2;
  }

  return chunks;
};


// Process all PDF pages
const createChunks = (pages) => {

  const allChunks = [];

  pages.forEach((page) => {

    // Split each page separately
    const pageChunks = chunkText(page.text);

    pageChunks.forEach((chunk, index) => {

      allChunks.push({
        pageNumber: page.pageNumber,
        chunkIndex: index,
        text: chunk
      });

    });

  });

  return allChunks;
};


module.exports = {
  chunkText,
  createChunks
};
