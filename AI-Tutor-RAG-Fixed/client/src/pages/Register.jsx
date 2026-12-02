import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api";
import { useAuth } from "../context/AuthContext";

export default function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setMessage("");
    try {
      const { data } = await api.post("/auth/register", formData);
      login(data.token, data.user);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to create your account. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <span className="eyebrow">GET STARTED</span>
        <h1>Create your account</h1>
        <p>A few details and your learning space is ready.</p>
        <form className="form-stack" onSubmit={handleSubmit}>
          <label className="form-field">Full name
            <input type="text" name="name" autoComplete="name" placeholder="Your name" value={formData.name} onChange={(e) => setFormData({...formData,name:e.target.value})} required disabled={loading} />
          </label>
          <label className="form-field">Email address
            <input type="email" name="email" autoComplete="email" placeholder="you@example.com" value={formData.email} onChange={(e) => setFormData({...formData,email:e.target.value})} required disabled={loading} />
          </label>
          <label className="form-field">Password
            <input type="password" name="password" autoComplete="new-password" minLength={6} placeholder="At least 6 characters" value={formData.password} onChange={(e) => setFormData({...formData,password:e.target.value})} required disabled={loading} />
          </label>
          <button className="btn-primary" type="submit" disabled={loading}>{loading ? "Creating account..." : "Create account"}</button>
        </form>
        {message && <p className="form-message error" role="alert">{message}</p>}
        <p className="auth-switch">Already have an account? <Link to="/login">Log in</Link></p>
      </section>
    </main>
  );
}
