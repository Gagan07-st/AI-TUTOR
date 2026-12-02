import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage("");
    try {
      const { data } = await api.post("/auth/login", formData);
      login(data.token, data.user);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to log in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">WELCOME BACK</span>
        <h1>Log in to AI Tutor</h1>
        <p>Pick up where you left off and keep learning.</p>
        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="form-field">Email address
            <input type="email" name="email" autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={(e) => setFormData({...formData,email:e.target.value})} required disabled={loading} />
          </label>
          <label className="form-field">Password
            <input type="password" name="password" autoComplete="current-password" placeholder="Enter your password" value={formData.password} onChange={(e) => setFormData({...formData,password:e.target.value})} required disabled={loading} />
          </label>
          <button className="btn-primary" type="submit" disabled={loading}>{loading ? "Logging in..." : "Log in"}</button>
        </form>
        {message && <p className="form-message error" role="alert">{message}</p>}
        <p className="auth-switch">New to AI Tutor? <Link to="/register">Create an account</Link></p>
      </section>
    </main>
  );
}
