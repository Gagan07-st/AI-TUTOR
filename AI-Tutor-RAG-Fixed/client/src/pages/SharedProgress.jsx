import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../api";

export default function SharedProgress() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get(`/study/share/${encodeURIComponent(token)}`).then((response) => setData(response.data)).catch((err) => setError(err.response?.data?.message || "This progress link is unavailable."));
  }, [token]);

  if (error) return <main className="page-wrap"><div className="empty-note">{error}</div></main>;
  if (!data) return <div className="loading-page">Loading shared progress…</div>;
  const totalScore = data.results.reduce((sum, item) => sum + item.score, 0);
  const totalQuestions = data.results.reduce((sum, item) => sum + item.totalQuestions, 0);
  const subjectScores = {};
  data.results.forEach((item) => {
    const subject = subjectScores[item.subject] || (subjectScores[item.subject] = { score: 0, total: 0 });
    subject.score += item.score;
    subject.total += item.totalQuestions;
  });

  return (
    <main className="page-wrap shared-progress">
      <header className="page-heading"><span className="eyebrow">SHARED LEARNING OVERVIEW</span><h1>{data.name.split(" ")[0]}’s progress</h1><p>A read-only snapshot of quiz performance and current learning goals.</p></header>
      <section className="stats"><article className="stat-card"><span className="stat-label">Quizzes completed</span><p>{data.results.length}</p></article><article className="stat-card"><span className="stat-label">Average score</span><p>{totalQuestions ? Math.round(totalScore / totalQuestions * 100) : 0}%</p></article><article className="stat-card"><span className="stat-label">Questions attempted</span><p>{totalQuestions}</p></article></section>
      <h2 className="section-title">Subject performance</h2>
      {Object.entries(subjectScores).length ? Object.entries(subjectScores).map(([subject, value]) => <article className="result-card" key={subject}><div className="shared-subject"><strong>{subject}</strong><strong>{Math.round(value.score / value.total * 100)}%</strong></div><div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.round(value.score / value.total * 100)}%` }} /></div></article>) : <div className="empty-note">No quiz results have been shared yet.</div>}
      <h2 className="section-title">Current learning goals</h2>
      {data.goals.length ? data.goals.map((goal) => <article className="result-card" key={goal._id}><strong>{goal.title}</strong><p>Target: {new Date(goal.targetDate).toLocaleDateString()}</p></article>) : <div className="empty-note">No open learning goals.</div>}
      <p className="share-privacy-note">This view is read-only. Private chats, notes, and account details are not included.</p>
    </main>
  );
}
