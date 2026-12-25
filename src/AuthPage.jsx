import { useEffect, useState } from "react";
import { Heart, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import mascot from "../assets/character_polished.png";

export default function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("signup");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    fetch("/api/auth/me", { credentials: "include" })
      .then((response) => {
        if (response.ok && current) navigate("/app", { replace: true });
      })
      .catch(() => {
        if (current) setError("Pinku could not reach the sign-in service. Check that the API is running.");
      })
      .finally(() => { if (current) setCheckingSession(false); });
    return () => { current = false; };
  }, [navigate]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(mode === "signup" ? { displayName } : {}),
          email,
          password,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Unable to sign in.");
      navigate("/app", { replace: true, state: { promptToAddTask: true } });
    } catch (requestError) {
      setError(requestError.message || "Could not reach Pinku. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="landing-page">
      <section className="landing-story" aria-label="About Pinku">
        <div className="landing-brand"><span className="landing-brand-icon"><Heart size={19} fill="currentColor" /></span><span>Pinku<i>.</i></span></div>
        <div className="landing-copy">
          <span className="landing-eyebrow"><Sparkles size={14} /> A GENTLER WAY TO GET STARTED</span>
          <h1>Big things begin with one tiny step.</h1>
          <p>Pinku is your kind, no-pressure body-doubling buddy—helping you break tasks into little steps, find a soft rhythm, and celebrate every win.</p>
        </div>
        <img className="landing-mascot" src={mascot} alt="Pinku, your gentle body-doubling buddy" />
        <p className="landing-punchline">You don’t have to do it all.<br /><strong>Just begin, together.</strong></p>
        <span className="landing-sparkle sparkle-one">✦</span>
        <span className="landing-sparkle sparkle-two">✧</span>
      </section>

      <aside className="auth-sidebar" aria-label={mode === "signup" ? "Create your Pinku account" : "Sign in to Pinku"}>
        <div className="auth-panel-highlight" />
        <div className="auth-heading">
          <span className="auth-overline">{mode === "signup" ? "YOUR SPACE, YOUR PACE" : "WELCOME BACK, FRIEND"}</span>
          <h2>{mode === "signup" ? "Let’s make starting softer." : "Your gentle space awaits."}</h2>
          <p>{mode === "signup" ? "Create an account to keep your little wins safe." : "Sign in to pick up right where you left off."}</p>
        </div>
        <div className="auth-tabs" role="tablist" aria-label="Account options">
          <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); }}>Sign up</button>
          <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Log in</button>
        </div>
        <form className="auth-form" onSubmit={submit}>
          {mode === "signup" && (
            <label>
              Your name
              <input autoComplete="name" required maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="What should Pinku call you?" />
            </label>
          )}
          <label>
            Email address
            <input type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </label>
          <label>
            Password
            <input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
          </label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={submitting || checkingSession}>
            {submitting ? "One moment…" : mode === "signup" ? "Create my account" : "Log in gently"}
          </button>
        </form>
        <p className="auth-privacy">Your tasks and little wins stay with your account.</p>
      </aside>
    </main>
  );
}
