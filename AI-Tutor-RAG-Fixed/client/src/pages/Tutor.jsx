import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { uploadPDF, processPDF, askPDFQuestion } from "../api/pdfApi";

const welcomeMessage = {
  role: "ai",
  text: "Hello! I'm your AI Tutor. What would you like to learn?",
};

export default function Tutor() {
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState("");
  const [level, setLevel] = useState("beginner");
  const [subject, setSubject] = useState("javascript");
  const [loading, setLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [chatId, setChatId] = useState(null);
  const [lastQuestion, setLastQuestion] = useState("");
  const [messages, setMessages] = useState([welcomeMessage]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [teachBack, setTeachBack] = useState(false);
  const [listening, setListening] = useState(false);

  const [selectedPDF, setSelectedPDF] = useState(null);
  const [fileId, setFileId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  const fetchChatHistory = async () => {
    try {
      const { data } = await api.get("/chats");
      setChatHistory(data.chats || []);
    } catch (err) {
      console.error("Failed to load chat history:", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchChatHistory();
  }, []);

  const handlePDFUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      setError("Please select a PDF file.");
      event.target.value = "";
      return;
    }

    try {
      setError("");
      setSelectedPDF(file);
      setUploading(true);

      const uploadResponse = await uploadPDF(file);
      const uploadedFileId =
        uploadResponse.file?.fileId ?? uploadResponse.fileId;

      if (!uploadedFileId) {
        throw new Error("Missing fileId in upload response.");
      }

      setFileId(uploadedFileId);
      setUploading(false);
      setProcessing(true);

      await processPDF(uploadedFileId, file.name);

      setProcessing(false);
      setMessages([
        {
          role: "ai",
          text: `Loaded **${file.name}**. Ask me anything about its contents!`,
        },
      ]);
      setChatId(null);
      setLastQuestion("");
    } catch (err) {
      console.error("PDF upload error:", err);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Failed to upload or process PDF."
      );
      setUploading(false);
      setProcessing(false);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const clearPDF = () => {
    setSelectedPDF(null);
    setFileId("");
    setQuestion("");
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const startNewChat = () => {
    setMessages([welcomeMessage]);
    setSubject("javascript");
    setChatId(null);
    setLastQuestion("");
    setMessage("");
    setQuestion("");
    setError("");
    clearPDF();
  };

  const openChat = (chat) => {
    setMessages(chat.messages || [welcomeMessage]);
    setSubject(chat.subject || "javascript");
    setChatId(chat._id);
    const previousQuestion = [...(chat.messages || [])]
      .reverse()
      .find((item) => item.role === "user");
    setLastQuestion(previousQuestion?.text || "");
    setMessage("");
    setError("");
  };

  const deleteChat = async (event, id) => {
    event.stopPropagation();
    try {
      await api.delete(`/chats/${id}`);
      setChatHistory((previous) => previous.filter((chat) => chat._id !== id));
      if (id === chatId) startNewChat();
    } catch (err) {
      console.error("Failed to delete chat:", err);
    }
  };

  const askAI = async (prompt, history = messages) => {
    if (fileId) {
      const response = await askPDFQuestion(fileId, prompt);
      return {
        answer: response.answer,
        sources: response.sources,
      };
    }

    const { data } = await api.post("/ai/chat", {
      message: prompt,
      level,
      subject,
      history,
    });
    return {
      answer: data.answer,
      sources: data.sources,
    };
  };

  const saveChatMessage = async (userText, aiText, aiType = "answer") => {
    try {
      const { data } = await api.post("/chats", {
        subject,
        message: userText,
        answer: aiText,
        aiType,
        chatId,
      });
      setChatId(data.chat._id);
      await fetchChatHistory();
    } catch (err) {
      console.error("Failed to save chat:", err);
    }
  };

  const sendPrompt = async (prompt, type = "answer") => {
    if (!prompt.trim() || loading || uploading || processing) return;
    const userText = prompt.trim();
    const previousMessages = messages;
    setLastQuestion(userText);
    setMessage("");
    setError("");
    setMessages((previous) => [...previous, { role: "user", text: userText }]);
    setLoading(true);

    try {
      let aiPrompt = userText;
      if (type === "hint") {
        aiPrompt = `Give me only a helpful hint. Do not provide the complete answer or solve it fully.\n\nQuestion:\n${userText}`;
      }
      if (type === "regenerate") {
        aiPrompt = `Explain this question again using a different approach. Make it clearer and easier to understand.\n\nQuestion:\n${userText}`;
      }
      if (type === "teach-back") {
        aiPrompt = `The student is using teach-back practice. Review their explanation below. First name what they understood correctly, then gently correct any gaps or misconceptions, then ask one short follow-up question. Do not simply replace their explanation with a lecture.\n\nStudent explanation:\n${userText}`;
      }
      const { answer, sources } = await askAI(aiPrompt, previousMessages);
      const displayText = type === "hint" ? `💡 Hint: ${answer}` : answer;
      setMessages((previous) => [
        ...previous,
        { role: "ai", text: displayText, ...(sources ? { sources } : {}) },
      ]);
      await saveChatMessage(userText, displayText, type);
    } catch (err) {
      console.error("AI Tutor request failed:", err);
      const messageText =
        err.response?.data?.message ||
        "Sorry, I couldn't get a response. Please try again.";
      setMessages((previous) => [...previous, { role: "ai", text: messageText }]);
    } finally {
      setLoading(false);
    }
  };

  const handleAskPDF = async (e) => {
    e.preventDefault();
    if (!question.trim() || !fileId || loading || uploading || processing) return;

    const pdfQuestion = question.trim();
    setQuestion("");
    await sendPrompt(pdfQuestion, "answer");
  };

  const handleSend = () => sendPrompt(message, teachBack ? "teach-back" : "answer");
  const handleHint = () => sendPrompt(message, "hint");
  const handleRegenerate = () =>
    lastQuestion && sendPrompt(lastQuestion, "regenerate");

  const startVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Voice input is not available in this browser. Try a recent version of Chrome or Edge.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.onresult = (event) => setMessage(event.results[0][0].transcript);
    recognition.onerror = () => setError("I could not hear that clearly. Please try again.");
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setError("");
    setListening(true);
    recognition.start();
  };

  const readLastReply = () => {
    const reply = [...messages].reverse().find((item) => item.role === "ai" && item.text)?.text;
    if (!reply || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(reply.replace(/[#*_`>]/g, " "));
    utterance.lang = "en-IN";
    window.speechSynthesis.speak(utterance);
  };

  const makeChatCards = () => {
    const chatText = messages.filter((item) => item.role !== "ai" || item.text !== welcomeMessage.text).map((item) => `${item.role === "ai" ? "Tutor" : "Student"}: ${item.text}`).join("\n\n").slice(-7800);
    navigate("/flashcards", { state: { chatText, source: `Tutor chat · ${subject}` } });
  };

  const busy = loading || uploading || processing;

  return (
    <main className="tutor-page">
      <header className="tutor-topbar">
        <div>
          <span className="eyebrow">YOUR LEARNING COMPANION</span>
          <h1>AI Tutor</h1>
          <p>Ask questions, explore ideas, and learn step by step.</p>
        </div>
        <div className="tutor-controls">
          <button type="button" className="btn-secondary" onClick={makeChatCards}>✦ Make flashcards</button>
          <label>
            Subject
            <select
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              disabled={busy}
            >
              <option value="javascript">JavaScript</option>
              <option value="java">Java</option>
              <option value="dsa">DSA</option>
              <option value="dbms">DBMS</option>
              <option value="os">Operating Systems</option>
              <option value="maths">Mathematics</option>
            </select>
          </label>
          <label>
            Level
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value)}
              disabled={busy}
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>
      </header>

      <section className={`teachback-banner ${teachBack ? "active" : ""}`}>
        <div><strong>Teach-back practice</strong><p>{teachBack ? "Explain the idea in your own words. Your tutor will point out what’s clear and what to revisit." : "Practice by explaining a concept in your own words and get focused feedback."}</p></div>
        <button type="button" className="btn-secondary" onClick={() => setTeachBack((value) => !value)} aria-pressed={teachBack}>{teachBack ? "Turn off" : "Try teach-back"}</button>
      </section>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      <section className="tutor-container">
        <aside className="chat-history">
          <div className="history-heading">
            <h2>Previous chats</h2>
            <button
              type="button"
              className="btn-secondary"
              onClick={startNewChat}
            >
              + New
            </button>
          </div>
          {historyLoading ? (
            <p>Loading chats...</p>
          ) : chatHistory.length === 0 ? (
            <div className="empty-note">
              Your saved conversations will appear here.
            </div>
          ) : (
            <div className="history-list">
              {chatHistory.map((chat) => (
                <div
                  key={chat._id}
                  className={`history-item ${
                    chat._id === chatId ? "selected" : ""
                  }`}
                  onClick={() => openChat(chat)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) =>
                    event.key === "Enter" && openChat(chat)
                  }
                >
                  <div className="history-copy">
                    <strong>
                      {chat.title ||
                        chat.messages?.find((item) => item.role === "user")
                          ?.text ||
                        "Untitled chat"}
                    </strong>
                    <p>{chat.subject}</p>
                  </div>
                  <button
                    type="button"
                    className="btn-danger"
                    aria-label="Delete conversation"
                    onClick={(event) => deleteChat(event, chat._id)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </aside>

        <section className="chat-main" aria-label="AI Tutor conversation">
          <div className="chat-box">
            {messages.length === 1 && !fileId && (
              <div className="empty-state">
                <div
                  className="feature-icon"
                  style={{
                    margin: "0 auto 14px",
                    width: 54,
                    height: 54,
                    fontSize: 24,
                  }}
                >
                  ✦
                </div>
                <h2>What would you like to understand?</h2>
                <p>
                  Choose a prompt to get started, or type your own question below.
                </p>
                <div className="suggestions">
                  <button
                    type="button"
                    onClick={() => setMessage("Explain JavaScript closures")}
                  >
                    Explain JavaScript closures
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessage("What is binary search?")}
                  >
                    What is binary search?
                  </button>
                  <button
                    type="button"
                    onClick={() => setMessage("Explain OOP in Java")}
                  >
                    Explain OOP in Java
                  </button>
                </div>
              </div>
            )}

            {messages.map((msg, index) => (
              <article key={`${index}-${msg.role}`} className={`message ${msg.role}`}>
                <strong>{msg.role === "ai" ? "AI Tutor" : "You"}</strong>
                {msg.role === "ai" ? (
                  <div className="ai-response">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ className, children, ...props }) {
                          return <code className={className} {...props}>{children}</code>;
                        },
                        pre({ children }) {
                          const code = String(children?.props?.children ?? "").replace(/\n$/, "");
                          return (
                            <div className="code-block">
                              <div className="code-header">
                                <span>{children?.props?.className?.replace("language-", "") || "Code"}</span>
                                <button type="button" onClick={() => navigator.clipboard?.writeText(code)}>Copy code</button>
                              </div>
                              <pre>{children}</pre>
                            </div>
                          );
                        },
                      }}
                    >
                      {msg.text}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p>{msg.text}</p>
                )}
              </article>
            ))}
            {loading && (
              <div className="message ai">
                <strong>AI Tutor</strong>
                <p className="typing">Thinking through your question…</p>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {(uploading || processing || selectedPDF) && (
            <div className="pdf-status-bar">
              {uploading && <span>Uploading PDF...</span>}
              {processing && <span>Processing PDF...</span>}
              {!uploading && !processing && selectedPDF && (
                <span className="pdf-badge">
                  📄 {selectedPDF.name}
                  {fileId && " (Ready)"}
                  <button
                    type="button"
                    aria-label="Remove PDF"
                    onClick={clearPDF}
                    disabled={busy}
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}

          {fileId && (
            <form className="pdf-question-form" onSubmit={handleAskPDF}>
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask anything about your PDF..."
                disabled={busy}
              />
              <button type="submit" disabled={busy || !question.trim()}>
                {loading ? "Thinking..." : "Ask PDF"}
              </button>
            </form>
          )}

          <form
            className="chat-input"
            onSubmit={(event) => {
              event.preventDefault();
              handleSend();
            }}
          >
            <button type="button" className="voice-control" onClick={startVoiceInput} disabled={busy || listening} title="Ask by speaking">{listening ? "Listening…" : "🎙️ Speak"}</button>
            <button type="button" className="voice-control" onClick={readLastReply} disabled={!messages.some((item) => item.role === "ai" && item.text) || !window.speechSynthesis} title="Read the latest tutor response aloud">🔊 Read reply</button>
            <input
              aria-label="Ask your question"
              type="text"
              placeholder="Ask your question..."
              value={message}
              disabled={busy}
              onChange={(event) => setMessage(event.target.value)}
            />
            <div className="pdf-upload">
              <input
                ref={fileInputRef}
                id="pdf-upload"
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePDFUpload}
                disabled={busy}
                style={{ display: "none" }}
              />
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileInputRef.current?.click()}
                disabled={busy}
              >
                📄 Upload Study PDF
              </button>
            </div>
            <button
              type="button"
              onClick={handleHint}
              disabled={busy || !message.trim()}
            >
              💡 Hint
            </button>
            {lastQuestion && (
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={busy}
              >
                ↻ Retry explanation
              </button>
            )}
            <button type="submit" disabled={busy || !message.trim()}>
              {loading ? "Thinking..." : "Send →"}
            </button>
          </form>
        </section>
      </section>
    </main>
  );
}
