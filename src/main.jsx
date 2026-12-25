import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import App from "./App.jsx";
import AuthPage from "./AuthPage.jsx";
import "./styles.css";

function ProtectedApp() {
  const navigate = useNavigate();
  const [authState, setAuthState] = React.useState({ loading: true, user: null, error: "" });

  React.useEffect(() => {
    let current = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) {
          navigate("/", { replace: true });
          return;
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to verify your session.");
        if (current) setAuthState({ loading: false, user: result.user, error: "" });
      })
      .catch((error) => {
        if (current) setAuthState({ loading: false, user: null, error: error.message });
      });
    return () => { current = false; };
  }, [navigate]);

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error("Unable to sign out. Please try again.");
      navigate("/", { replace: true });
    } catch (error) {
      setAuthState((state) => ({ ...state, error: error.message }));
    }
  }

  if (authState.loading) return <p className="route-loading" role="status">Opening your Pinku space…</p>;
  if (authState.error) return <main className="route-error" role="alert">{authState.error}<button onClick={() => window.location.reload()}>Try again</button></main>;
  if (!authState.user) return <Navigate to="/" replace />;
  return <App user={authState.user} onLogout={logout} />;
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AuthPage />} />
        <Route path="/app" element={<ProtectedApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
