import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Home from "./components/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Tutor from "./pages/Tutor";
import Quiz from "./pages/Quiz";
import Flashcards from "./pages/Flashcards";
import SharedProgress from "./pages/SharedProgress";
import ProtectedRoute from "./components/ProtectedRoute";
import PublicRoute from "./components/PublicRoute";
import api from "./api";
import { useAuth } from "./context/AuthContext";

function ReminderWatcher() {
  const { user } = useAuth();
  useEffect(() => {
    if (!user) return undefined;
    const reminderKey = `ai-tutor-reminder-settings-${user.id || user._id}`;
    const localDayKey = () => {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    };
    const check = () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      try {
        const settings = JSON.parse(localStorage.getItem(reminderKey) || "null");
        if (!settings?.enabled) return;
        const now = new Date();
        const current = now.getHours() * 60 + now.getMinutes();
        const [hours, minutes] = settings.time.split(":").map(Number);
        const firedKey = `ai-tutor-reminder-${user.id || user._id}-${localDayKey()}`;
        if (current >= hours * 60 + minutes && localStorage.getItem(firedKey) !== "yes") {
          new Notification("Your study break is ready", { body: "Review a flashcard or make progress on a learning goal." });
          localStorage.setItem(firedKey, "yes");
        }
      } catch (error) {
        console.error("Unable to check local study reminder:", error);
      }
    };
    api.get(`/study/dashboard?today=${localDayKey()}`).then(({ data }) => {
      localStorage.setItem(reminderKey, JSON.stringify({ enabled: data.reminderEnabled, time: data.reminderTime }));
      check();
    }).catch((error) => console.error("Unable to load study reminder:", error));
    const timer = window.setInterval(check, 30000);
    return () => window.clearInterval(timer);
  }, [user]);
  return null;
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("ai-tutor-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("ai-tutor-theme", theme);
    } catch {
      // The theme still works for this session when storage is unavailable.
    }
  }, [theme]);

  return (
    <BrowserRouter>
      <ReminderWatcher />
      <Navbar theme={theme} onToggleTheme={() => setTheme((value) => value === "dark" ? "light" : "dark")} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/tutor" element={<ProtectedRoute><Tutor /></ProtectedRoute>} />
        <Route path="/quiz" element={<ProtectedRoute><Quiz /></ProtectedRoute>} />
        <Route path="/flashcards" element={<ProtectedRoute><Flashcards /></ProtectedRoute>} />
        <Route path="/share/:token" element={<SharedProgress />} />
        <Route path="*" element={<main className="page-wrap"><h1>Page not found</h1><p>The page you're looking for doesn't exist.</p></main>} />
      </Routes>
    </BrowserRouter>
  );
}
