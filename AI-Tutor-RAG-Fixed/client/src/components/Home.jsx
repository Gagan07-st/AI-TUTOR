import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const features = [
  { icon: "✦", title: "Learn at your pace", text: "Choose a subject and learning level that match where you are right now." },
  { icon: "⌘", title: "Ask your AI Tutor", text: "Get clear explanations, helpful hints, and another way to understand a topic." },
  { icon: "◎", title: "Track your progress", text: "Review quiz results and see which subjects need a little more practice." },
];

export default function Home() {
  const { user } = useAuth();
  return (
    <main className="home">
      <section className="home-hero">
        <div className="hero-content">
          <span className="hero-pill">✦ YOUR PERSONAL LEARNING SPACE</span>
          <h1>Understand more.<br /><span>Learn smarter.</span></h1>
          <p>Your personal AI tutor helps you explore concepts, practice what you learn, and keep track of your progress — all in one place.</p>
          <div className="hero-actions">
            <Link className="btn-primary" to={user ? "/dashboard" : "/register"}>{user ? "Go to Dashboard" : "Start learning"} →</Link>
            <Link className="btn-secondary" to="/tutor">Explore AI Tutor</Link>
          </div>
        </div>
      </section>
      <section className="home-content">
        <span className="eyebrow" style={{display:"block",textAlign:"center"}}>BUILT AROUND YOUR LEARNING</span>
        <h2>Everything you need to keep moving</h2>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.title}>
              <div className="feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
