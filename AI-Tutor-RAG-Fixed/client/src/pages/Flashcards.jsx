import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../api";

export default function Flashcards() {
  const location = useLocation();
  const [material, setMaterial] = useState(location.state?.chatText || "");
  const [source, setSource] = useState(location.state?.source || "Study notes");
  const [cards, setCards] = useState([]);
  const [current, setCurrent] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/flashcards").then(({ data }) => setCards(data.cards || [])).catch((err) => console.error("Unable to load flashcards:", err));
  }, []);

  const generate = async (event) => {
    event.preventDefault();
    if (!material.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/flashcards/generate", { text: material.trim(), source });
      setCards((previous) => [...data.cards, ...previous]);
      setCurrent(0);
      setRevealed(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not create flashcards. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const removeCard = async (id) => {
    try {
      await api.delete(`/flashcards/${id}`);
      setCards((previous) => previous.filter((card) => card._id !== id));
      setCurrent(0);
      setRevealed(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not delete this card.");
    }
  };

  const activeCard = cards[current];

  return (
    <main className="page-wrap flashcards-page">
      <header className="page-heading"><span className="eyebrow">QUICK RECALL PRACTICE</span><h1>Flashcards</h1><p>Turn your study notes or tutor conversations into a deck you can review anytime.</p></header>
      <section className="flashcard-create">
        <h2>Create a deck</h2>
        <form className="goal-form" onSubmit={generate}>
          <label className="form-field">Deck name <input value={source} maxLength={80} onChange={(event) => setSource(event.target.value)} placeholder="Study notes or tutor chat" /></label>
          <label className="form-field">Paste notes or a tutor conversation <textarea value={material} maxLength={8000} rows={6} onChange={(event) => setMaterial(event.target.value)} placeholder="Paste your notes here, or open Flashcards from a tutor conversation to use that chat." /></label>
          <button className="btn-primary" type="submit" disabled={loading || !material.trim()}>{loading ? "Creating cards…" : "Generate 5 flashcards →"}</button>
        </form>
        {error && <p className="form-message error" role="alert">{error}</p>}
      </section>

      <section className="flashcard-study">
        <div className="review-heading"><div><span className="eyebrow">YOUR DECK</span><h2>Review flashcards</h2></div>{cards.length > 0 && <span className="review-count">{current + 1} of {cards.length}</span>}</div>
        {!activeCard ? <div className="review-empty">Your generated flashcards will appear here.</div> : (
          <>
            <button type="button" className={`flashcard ${revealed ? "revealed" : ""}`} onClick={() => setRevealed((value) => !value)} aria-label={revealed ? "Show flashcard question" : "Reveal flashcard answer"}>
              <span>{revealed ? "ANSWER" : "QUESTION"}</span><strong>{revealed ? activeCard.back : activeCard.front}</strong><small>Click to {revealed ? "see question" : "reveal answer"}</small>
            </button>
            <div className="flashcard-actions"><button type="button" className="btn-secondary" onClick={() => { setCurrent((value) => (value - 1 + cards.length) % cards.length); setRevealed(false); }}>← Previous</button><button type="button" className="btn-secondary" onClick={() => { setCurrent((value) => (value + 1) % cards.length); setRevealed(false); }}>Next →</button><button type="button" className="flashcard-delete" onClick={() => removeCard(activeCard._id)}>Delete card</button></div>
            <p className="flashcard-source">From: {activeCard.source}</p>
          </>
        )}
      </section>
    </main>
  );
}
