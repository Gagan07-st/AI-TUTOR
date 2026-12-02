import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar({ theme, onToggleTheme }) {
  const { user, logout, loading } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="navbar">
      <Link to="/" className="logo">
        <span className="logo-mark">✦</span>
        <span>AI <span style={{color:"var(--primary)"}}>Tutor</span></span>
      </Link>
      <nav className="nav-links" aria-label="Main navigation">
        <button type="button" className="theme-toggle" onClick={onToggleTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}>
          {theme === "dark" ? "☀ Light" : "☾ Dark"}
        </button>
        {user ? (
          <>
            <NavLink to="/dashboard">Dashboard</NavLink>
            <NavLink to="/tutor">AI Tutor</NavLink>
            <NavLink to="/quiz">Quiz</NavLink>
            <NavLink to="/flashcards">Flashcards</NavLink>
            <span className="user-name">{user.name}</span>
            <button onClick={handleLogout}>Log out</button>
          </>
        ) : !loading ? (
          <>
            <NavLink to="/login">Log in</NavLink>
            <Link className="btn-primary" to="/register">Create account</Link>
          </>
        ) : null}
      </nav>
    </header>
  );
}
