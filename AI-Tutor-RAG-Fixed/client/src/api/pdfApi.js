import api from "../api";

// 1. Upload PDF
export const uploadPDF = async (file) => {
  const formData = new FormData();
  formData.append("pdf", file);

  const response = await api.post("/pdf/upload", formData);

  return response.data;
};

// 2. Process uploaded PDF
export const processPDF = async (fileId, originalName) => {
  const response = await api.post(
    `/pdf/${encodeURIComponent(fileId)}/extract`,
    { originalName }
  );

  return response.data;
};

// 3. Ask a question about PDF
export const askPDFQuestion = async (fileId, question, level = "beginner") => {
  const response = await api.post(
    `/pdf/${encodeURIComponent(fileId)}/ask`,
    {
      question,
      level,
    }
  );

  return response.data;
};
