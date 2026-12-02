import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const localDayKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export default function Dashboard() {
  const { user } = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recommendation, setRecommendation] = useState(null);
  const [recommendationLoading, setRecommendationLoading] = useState(true);
  const [reviewItems, setReviewItems] = useState([]);
  const [dueReviewCount, setDueReviewCount] = useState(0);
  const [revealedReview, setRevealedReview] = useState(null);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [studyInfo, setStudyInfo] = useState({ reminderEnabled: false, reminderTime: "18:00", streak: 0, activeToday: false, goals: [], shareToken: "" });
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDate, setGoalDate] = useState("");
  const [studyMessage, setStudyMessage] = useState("");
  const [shareLink, setShareLink] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const [resultsResponse, recommendationResponse, reviewResponse, studyResponse] = await Promise.allSettled([
          api.get("/results"),
          api.get("/recommendations"),
          api.get("/reviews"),
          api.get(`/study/dashboard?today=${localDayKey()}`),
        ]);
        if (resultsResponse.status === "fulfilled") {
          setResults(resultsResponse.value.data.results || []);
        } else {
          console.error("Unable to load quiz results:", resultsResponse.reason);
        }
        if (recommendationResponse.status === "fulfilled") {
          setRecommendation(recommendationResponse.value.data || null);
        } else {
          console.error("Unable to load recommendation:", recommendationResponse.reason);
        }
        if (reviewResponse.status === "fulfilled") {
          setReviewItems(reviewResponse.value.data.items || []);
          setDueReviewCount(reviewResponse.value.data.dueCount || 0);
        } else {
          console.error("Unable to load spaced reviews:", reviewResponse.reason);
        }
        if (studyResponse.status === "fulfilled") {
          setStudyInfo(studyResponse.value.data);
          if (studyResponse.value.data.shareToken) setShareLink(`${window.location.origin}/share/${studyResponse.value.data.shareToken}`);
        } else {
          console.error("Unable to load study goals and reminders:", studyResponse.reason);
        }
      } catch (error) {
        console.error("Unable to load dashboard:", error);
      } finally {
        setLoading(false);
        setRecommendationLoading(false);
      }
    };
    loadDashboard();
  }, []);

  const saveReminder = async (enabled, time = studyInfo.reminderTime) => {
    setStudyMessage("");
    if (enabled && "Notification" in window && Notification.permission === "default") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStudyMessage("Allow notifications in your browser to enable reminders.");
        return;
      }
    }
    if (enabled && !("Notification" in window)) {
      setStudyMessage("This browser does not support desktop notifications.");
      return;
    }
    if (enabled && Notification.permission !== "granted") {
      setStudyMessage("Browser notifications are blocked. Allow them in your browser settings to enable reminders.");
      return;
    }
    try {
      const { data } = await api.put("/study/reminder", { enabled, time });
      setStudyInfo((previous) => ({ ...previous, reminderEnabled: data.reminderEnabled, reminderTime: data.reminderTime }));
      localStorage.setItem(`ai-tutor-reminder-settings-${user?.id || user?._id}`, JSON.stringify({ enabled: data.reminderEnabled, time: data.reminderTime }));
      setStudyMessage(enabled ? "Daily reminder saved. It will appear while the app is open." : "Daily reminder turned off.");
    } catch (error) {
      setStudyMessage(error.response?.data?.message || "Could not save your reminder.");
    }
  };

  const createGoal = async (event) => {
    event.preventDefault();
    if (!goalTitle.trim() || !goalDate) return;
    try {
      const { data } = await api.post("/study/goals", { title: goalTitle.trim(), targetDate: goalDate });
      setStudyInfo((previous) => ({ ...previous, goals: [...previous.goals, data.goal].sort((a, b) => new Date(a.targetDate) - new Date(b.targetDate)) }));
      setGoalTitle("");
      setStudyMessage("Learning goal added.");
    } catch (error) {
      setStudyMessage(error.response?.data?.message || "Could not add this goal.");
    }
  };

  const updateGoal = async (goal, changes) => {
    try {
      if (typeof changes.completed === "boolean") {
        const { data } = await api.patch(`/study/goals/${goal._id}`, { completed: changes.completed });
        setStudyInfo((previous) => ({ ...previous, goals: previous.goals.map((item) => item._id === goal._id ? data.goal : item) }));
      } else {
        await api.delete(`/study/goals/${goal._id}`);
        setStudyInfo((previous) => ({ ...previous, goals: previous.goals.filter((item) => item._id !== goal._id) }));
      }
    } catch (error) {
      setStudyMessage(error.response?.data?.message || "Could not update this goal.");
    }
  };

  const shareProgress = async () => {
    try {
      const { data } = await api.post("/study/share");
      const link = `${window.location.origin}/share/${data.shareToken}`;
      setStudyInfo((previous) => ({ ...previous, shareToken: data.shareToken }));
      setShareLink(link);
      await navigator.clipboard?.writeText(link);
      setStudyMessage("Read-only progress link created and copied. Anyone with the link can view it until you revoke it.");
    } catch (error) {
      setStudyMessage(error.response?.data?.message || "Could not create a progress link.");
    }
  };

  const revokeShare = async () => {
    try {
      await api.delete("/study/share");
      setStudyInfo((previous) => ({ ...previous, shareToken: "" }));
      setShareLink("");
      setStudyMessage("Progress sharing has been turned off.");
    } catch (error) {
      setStudyMessage(error.response?.data?.message || "Could not revoke the sharing link.");
    }
  };

  const submitReview = async (item, correct) => {
    if (reviewSaving) return;
    setReviewSaving(true);
    try {
      const { data } = await api.post(`/reviews/${item._id}/answer`, { correct });
      setReviewItems((current) => current.filter((review) => review._id !== item._id));
      setDueReviewCount((count) => Math.max(0, count - 1));
      setRevealedReview(null);
      try {
        await api.post("/study/activity", { dayKey: localDayKey() });
      } catch (activityError) {
        console.error("Unable to log study activity:", activityError);
      }
      setStudyInfo((previous) => ({ ...previous, activeToday: true, streak: previous.activeToday ? previous.streak : Math.max(1, previous.streak + 1) }));
      if (correct) {
        setRecommendation((current) => current ? { ...current, reviewMessage: `Great recall. This card will return in ${data.nextReviewInDays} day${data.nextReviewInDays === 1 ? "" : "s"}.` } : current);
      }
    } catch (error) {
      console.error("Unable to schedule review:", error);
    } finally {
      setReviewSaving(false);
    }
  };

  const stats = useMemo(() => {
    const totalQuizzes = results.length;
    const totalScore = results.reduce((sum, item) => sum + item.score, 0);
    const totalQuestions = results.reduce((sum, item) => sum + item.totalQuestions, 0);
    const averageScore = totalQuestions ? Math.round((totalScore / totalQuestions) * 100) : 0;
    const subjects = {};
    results.forEach((item) => {
      if (!subjects[item.subject]) subjects[item.subject] = { score: 0, questions: 0 };
      subjects[item.subject].score += item.score;
      subjects[item.subject].questions += item.totalQuestions;
    });
    const subjectPerformance = Object.entries(subjects).map(([subject, value]) => ({
      subject,
      percentage: value.questions ? Math.round((value.score / value.questions) * 100) : 0,
    })).sort((a, b) => b.percentage - a.percentage);
    const progressData = [...results].reverse().map((item, index) => ({
      quiz: `Quiz ${index + 1}`,
      score: item.totalQuestions ? Math.round((item.score / item.totalQuestions) * 100) : 0,
    }));
    return { totalQuizzes, totalQuestions, averageScore, subjectPerformance, progressData };
  }, [results]);

  if (loading) return <div className="loading-page">Loading your learning progress...</div>;

  const strongest = stats.subjectPerformance[0];
  const weakest = stats.subjectPerformance[stats.subjectPerformance.length - 1];

  return (
    <main className="page-wrap">
      <header className="page-heading">
        <span className="eyebrow">YOUR LEARNING OVERVIEW</span>
        <h1>Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : " back"}.</h1>
        <p>Here's how your learning is progressing. Keep showing up and building momentum.</p>
      </header>

      <section className="stats">
        <article className="stat-card"><span className="stat-label">Quizzes completed</span><p>{stats.totalQuizzes}</p></article>
        <article className="stat-card"><span className="stat-label">Average score</span><p>{stats.averageScore}%</p></article>
        <article className="stat-card"><span className="stat-label">Questions attempted</span><p>{stats.totalQuestions}</p></article>
        <article className="stat-card streak-stat"><span className="stat-label">Current study streak</span><p>🔥 {studyInfo.streak} <small>day{studyInfo.streak === 1 ? "" : "s"}</small></p></article>
      </section>

      <section className="study-tools">
        <article className="study-tool-card">
          <span className="eyebrow">BUILD A ROUTINE</span><h2>Daily study reminder</h2>
          <p>Get a gentle browser notification at your chosen time while the app is open.</p>
          <div className="reminder-controls"><input aria-label="Daily reminder time" type="time" value={studyInfo.reminderTime} onChange={(event) => setStudyInfo((previous) => ({ ...previous, reminderTime: event.target.value }))} /><button type="button" className="btn-primary" onClick={() => saveReminder(true)}>{studyInfo.reminderEnabled ? "Update reminder" : "Enable reminder"}</button>{studyInfo.reminderEnabled && <button type="button" className="btn-secondary" onClick={() => saveReminder(false)}>Turn off</button>}</div>
          <small className="routine-note">Streak counts any day you finish a quiz or review a spaced-repetition card.</small>
        </article>
        <article className="study-tool-card goals-card">
          <span className="eyebrow">MAKE IT CONCRETE</span><h2>Learning goals</h2>
          <form className="goal-form goal-create" onSubmit={createGoal}><input aria-label="Goal title" value={goalTitle} maxLength={120} onChange={(event) => setGoalTitle(event.target.value)} placeholder="For example: Finish SQL joins" /><input aria-label="Goal target date" type="date" min={localDayKey()} value={goalDate} onChange={(event) => setGoalDate(event.target.value)} /><button className="btn-primary" type="submit" disabled={!goalTitle.trim() || !goalDate}>Add goal</button></form>
          {studyInfo.goals.length ? <ul className="goal-list">{studyInfo.goals.map((goal) => <li key={goal._id} className={goal.completed ? "completed" : ""}><label><input type="checkbox" checked={goal.completed} onChange={(event) => updateGoal(goal, { completed: event.target.checked })} /><span>{goal.title}<small>Due {new Date(goal.targetDate).toLocaleDateString()}</small></span></label><button type="button" className="goal-delete" onClick={() => updateGoal(goal, { delete: true })} aria-label="Delete learning goal">×</button></li>)}</ul> : <p className="routine-note">Add a target and date to make your next step clear.</p>}
        </article>
        <article className="study-tool-card share-card">
          <span className="eyebrow">OPTIONAL, READ-ONLY</span><h2>Share progress</h2><p>Create a link for a teacher or family member to view quiz scores and open goals. It never includes chats or notes.</p>
          {shareLink ? <><input className="share-link-input" readOnly value={shareLink} aria-label="Progress sharing link" /><div className="share-actions"><button type="button" className="btn-secondary" onClick={() => navigator.clipboard?.writeText(shareLink)}>Copy link</button><button type="button" className="goal-delete revoke-share" onClick={revokeShare}>Revoke link</button></div></> : <button type="button" className="btn-secondary" onClick={shareProgress}>Create sharing link</button>}
        </article>
      </section>
      {studyMessage && <p className="study-message" role="status">{studyMessage}</p>}

      <section className="review-section">
        <div className="review-heading"><div><span className="eyebrow">A LITTLE PRACTICE GOES A LONG WAY</span><h2>Spaced repetition</h2><p>Bring back missed questions just as they’re ready to stick.</p></div><span className="review-count">{dueReviewCount} due</span></div>
        {reviewItems.length === 0 ? (
          <div className="review-empty">{dueReviewCount ? "Your review cards are loading." : "No cards due today. Miss a quiz question and it will appear here for review."}</div>
        ) : (
          <div className="review-card">
            <div className="review-meta"><span>{reviewItems[0].subject}</span><span>Card 1 of {reviewItems.length}{dueReviewCount > reviewItems.length ? ` · ${dueReviewCount - reviewItems.length} more due` : ""}</span></div>
            <h3>{reviewItems[0].question}</h3>
            {revealedReview === reviewItems[0]._id ? (
              <div className="review-answer"><strong>{reviewItems[0].answer}</strong>{reviewItems[0].explanation && <p>{reviewItems[0].explanation}</p>}</div>
            ) : <button type="button" className="btn-secondary" onClick={() => setRevealedReview(reviewItems[0]._id)}>Reveal answer</button>}
            {revealedReview === reviewItems[0]._id && <div className="review-actions"><span>How well did you remember?</span><button type="button" className="review-again" disabled={reviewSaving} onClick={() => submitReview(reviewItems[0], false)}>Still learning · review tomorrow</button><button type="button" className="review-known" disabled={reviewSaving} onClick={() => submitReview(reviewItems[0], true)}>Got it · schedule later</button></div>}
          </div>
        )}
        {recommendation?.reviewMessage && <p className="review-thanks">{recommendation.reviewMessage}</p>}
      </section>

      <section className="subject-summary">
        <article className="stat-card">
          <span className="stat-label">Strongest subject</span>
          <p style={{fontSize:21}}>{strongest ? strongest.subject.toUpperCase() : "Not available"}</p>
          {strongest && <span className="stat-label">{strongest.percentage}% average</span>}
        </article>
        <article className="stat-card">
          <span className="stat-label">Needs more practice</span>
          <p style={{fontSize:21}}>{weakest ? weakest.subject.toUpperCase() : "Not available"}</p>
          {weakest && <span className="stat-label">{weakest.percentage}% average</span>}
        </article>
      </section>

      <section className="recommendation-card">
        <div className="recommendation-heading"><div><span className="eyebrow">YOUR NEXT BEST STEP</span><h2>AI study plan</h2></div><span className="plan-badge">{stats.totalQuizzes ? `${stats.totalQuizzes} quiz${stats.totalQuizzes === 1 ? "" : "zes"} analyzed` : "Ready when you are"}</span></div>
        {recommendationLoading ? <p>Reviewing your quiz performance...</p> : stats.totalQuizzes === 0 ? (
          <div className="recommendation-empty"><p>Take one quick quiz to get a study plan based on your strengths and the topics that need practice.</p><Link className="btn-primary recommendation-action" to="/quiz">Start a baseline quiz →</Link></div>
        ) : (
          <>
            <div className="recommendation-insights">
              <div><span>Focus next</span><strong>{weakest?.subject || recommendation?.focusSubject?.subject || "Keep exploring"}</strong><small>{weakest ? `${weakest.percentage}% so far` : "Build your learning history"}</small></div>
              <div><span>Doing well</span><strong>{strongest?.subject || recommendation?.strongestSubject?.subject || "—"}</strong><small>{strongest ? `${strongest.percentage}% average` : "Take more quizzes to compare"}</small></div>
              <div><span>Overall</span><strong>{stats.averageScore}%</strong><small>across {stats.totalQuizzes} quiz{stats.totalQuizzes === 1 ? "" : "zes"}</small></div>
            </div>
            <div className="recommendation-copy"><p className="recommendation-label">PERSONALIZED GUIDANCE</p><p className="recommendation-text">{recommendation?.recommendation || `Spend 15 minutes reviewing ${weakest?.subject || "your recent topics"}, then take a short quiz to check what stuck.`}</p></div>
            <div className="recommendation-footer"><span>Small, regular practice builds lasting progress.</span><Link to={`/quiz${weakest ? `?subject=${encodeURIComponent(weakest.subject)}` : ""}`}>Practice {weakest?.subject || "now"} →</Link></div>
          </>
        )}
      </section>

      <section className="progress-card">
        <h2>Learning progress</h2>
        <p>Your quiz scores over time</p>
        {stats.progressData.length === 0 ? (
          <div className="empty-note">Your progress chart will appear after your first quiz. <br /><Link to="/quiz">Take a quiz →</Link></div>
        ) : (
          <div style={{width:"100%",height:280,marginTop:18}}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.progressData} margin={{top:8,right:12,left:-18,bottom:4}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ececf3" />
                <XAxis dataKey="quiz" tick={{fontSize:12,fill:"#778096"}} />
                <YAxis domain={[0,100]} tickFormatter={(value)=>`${value}%`} tick={{fontSize:12,fill:"#778096"}} />
                <Tooltip formatter={(value)=>[`${value}%`,"Score"]} />
                <Line type="monotone" dataKey="score" stroke="#6558e8" strokeWidth={3} dot={{r:4,fill:"#6558e8"}} activeDot={{r:6}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <h2 className="section-title">Subject performance</h2>
      {stats.subjectPerformance.length === 0 ? <div className="empty-note">No subject data yet.</div> :
        stats.subjectPerformance.map((item) => (
          <article className="result-card" key={item.subject}>
            <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center"}}>
              <strong>{item.subject.toUpperCase()}</strong><strong>{item.percentage}%</strong>
            </div>
            <div className="progress-bar"><div className="progress-fill" style={{width:`${item.percentage}%`}} /></div>
          </article>
        ))}

      <h2 className="section-title">Recent quizzes</h2>
      {results.length === 0 ? <div className="empty-note">No quizzes completed yet.</div> :
        results.map((result) => (
          <article className="result-card" key={result._id}>
            <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
              <strong>{result.subject.toUpperCase()}</strong><span className="stat-label">{result.level}</span>
            </div>
            <p style={{margin:"7px 0 0"}}>Score: {result.score} / {result.totalQuestions}</p>
          </article>
        ))}
    </main>
  );
}
