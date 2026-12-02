import { useState } from "react";
import api from "../api";

const localDayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export default function Quiz() {
  const [questions, setQuestions] = useState([]);
  const [current, setCurrent] = useState(0);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const requestedSubject = new URLSearchParams(window.location.search).get("subject");
  const [subject, setSubject] = useState(requestedSubject || "javascript");
  const [level, setLevel] = useState("beginner");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [effectiveLevel, setEffectiveLevel] = useState("beginner");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [missedQuestions, setMissedQuestions] = useState([]);

  const generateQuiz = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/quiz/generate", { subject, level, topic, notes });
      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error("The quiz response was empty. Please try again.");
      }
      setQuestions(data.questions);
      setEffectiveLevel(data.effectiveLevel || level);
      setCurrent(0);
      setScore(0);
      setSelectedAnswer(null);
      setShowExplanation(false);
      setMissedQuestions([]);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Quiz generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (index) => {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(index);
    setShowExplanation(true);
    if (index === questions[current].answer) setScore((previous) => previous + 1);
    else setMissedQuestions((previous) => [...previous, {
      question: questions[current].question,
      answer: questions[current].options[questions[current].answer],
      explanation: questions[current].explanation,
    }]);
  };

  const nextQuestion = async () => {
    setSelectedAnswer(null);
    setShowExplanation(false);
    if (current === questions.length - 1) {
      setSaving(true);
      try {
        await api.post("/results", {
          subject,
          level: effectiveLevel,
          score,
          totalQuestions: questions.length,
        });
        try {
          await api.post("/study/activity", { dayKey: localDayKey() });
        } catch (activityError) {
          console.error("Unable to log study activity:", activityError);
        }
        if (missedQuestions.length) {
          try {
            await api.post("/reviews/missed", { subject, items: missedQuestions });
          } catch (reviewError) {
            setError(reviewError.response?.data?.message || "Quiz saved, but missed questions could not be added to your review list.");
          }
        }
      } catch (err) {
        setError(err.response?.data?.message || "Your quiz finished, but the result could not be saved.");
      } finally {
        setSaving(false);
        setCurrent(questions.length);
      }
      return;
    }
    setCurrent((previous) => previous + 1);
  };

  const resetQuiz = () => {
    setQuestions([]);
    setCurrent(0);
    setScore(0);
    setSelectedAnswer(null);
    setShowExplanation(false);
    setError("");
  };

  return (
    <main className="quiz-page">
      <header className="page-heading">
        <span className="eyebrow">PRACTICE AND IMPROVE</span>
        <h1>AI Quiz</h1>
        <p>Practice a topic, use your notes, and let adaptive difficulty meet you where you are.</p>
      </header>

      {questions.length === 0 ? (
        <section className="quiz-setup">
          <div>
            <h2>Set up your quiz</h2>
            <p>Choose what you want to practice.</p>
          </div>
          <div className="tutor-controls">
            <label>Subject
              <select value={subject} onChange={(e)=>setSubject(e.target.value)} disabled={loading}>
                <option value="javascript">JavaScript</option><option value="java">Java</option>
                <option value="dsa">DSA</option><option value="dbms">DBMS</option>
                <option value="os">Operating Systems</option><option value="maths">Mathematics</option>
              </select>
            </label>
            <label>Difficulty
              <select value={level} onChange={(e)=>setLevel(e.target.value)} disabled={loading}>
                <option value="adaptive">Adaptive (recommended)</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
              </select>
            </label>
          </div>
          <label className="form-field">Focus topic <input value={topic} maxLength={120} onChange={(e)=>setTopic(e.target.value)} placeholder="For example: arrays, recursion, SQL joins" /></label>
          <label className="form-field">Study notes <textarea value={notes} maxLength={6000} onChange={(e)=>setNotes(e.target.value)} rows={4} placeholder="Optional: paste notes to make questions from your material" /></label>
          <button className="generate-btn" onClick={generateQuiz} disabled={loading}>{loading ? "Preparing your quiz..." : "Generate quiz →"}</button>
          {error && <p className="form-message error" role="alert">{error}</p>}
        </section>
      ) : current === questions.length ? (
        <section className="quiz-result">
          <span className="eyebrow">QUIZ COMPLETED</span>
          <h2>Nice work!</h2>
          <p>Your score</p>
          <div style={{font:"800 48px Manrope",color:"var(--primary)",margin:"8px 0"}}>{score}<span style={{fontSize:22,color:"var(--muted)"}}> / {questions.length}</span></div>
          <p>{Math.round((score / questions.length) * 100)}% correct · {subject.toUpperCase()} · {effectiveLevel}{topic ? ` · ${topic}` : ""}</p>
          <button className="btn-primary" onClick={resetQuiz}>Choose another quiz</button>
          {error && <p className="form-message error">{error}</p>}
        </section>
      ) : (
        <section className="quiz-container">
          <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",marginBottom:20}}>
            <span className="eyebrow">QUESTION {current + 1} OF {questions.length}</span>
            <span className="stat-label">Score: {score}</span>
          </div>
          <div className="progress-bar" style={{marginBottom:24}}><div className="progress-fill" style={{width:`${((current+1)/questions.length)*100}%`}} /></div>
          <h2 className="question-text">{questions[current].question}</h2>
          <div className="options-list">
            {questions[current].options.map((option,index) => {
              let className = "option-btn";
              if (selectedAnswer !== null && index === questions[current].answer) className += " correct";
              else if (selectedAnswer === index) className += " incorrect";
              return <button key={`${current}-${index}`} className={className} onClick={()=>handleAnswer(index)} disabled={selectedAnswer !== null}>{String.fromCharCode(65+index)}. &nbsp;{option}</button>;
            })}
          </div>
          {showExplanation && (
            <div className="explanation-box">
              <p className={selectedAnswer === questions[current].answer ? "success-text" : "error-text"}>{selectedAnswer === questions[current].answer ? "Correct answer!" : "Not quite — keep learning!"}</p>
              <p><strong>Correct answer:</strong> {questions[current].options[questions[current].answer]}</p>
              <p>{questions[current].explanation}</p>
              <button className="next-btn" onClick={nextQuestion} disabled={saving}>{saving ? "Saving result..." : current === questions.length - 1 ? "View results →" : "Next question →"}</button>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
