import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import App from "./App.jsx";

export default function ProtectedApp() {
  const navigate = useNavigate();
  const location = useLocation();
  const [authState, setAuthState] = useState({ loading: true, user: null, error: "" });

  useEffect(() => {
    let current = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (response) => {
        if (response.status === 401) {
          navigate("/", { replace: true });
          return;
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Unable to verify your session.");
        if (current) {
          const promptToAddTask = location.state?.promptToAddTask === true;
          setAuthState({ loading: false, user: result.user, error: "", promptToAddTask });
          if (promptToAddTask) navigate("/app", { replace: true, state: null });
        }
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
  return <App user={authState.user} onLogout={logout} showLoginTaskPrompt={authState.promptToAddTask} />;
}
