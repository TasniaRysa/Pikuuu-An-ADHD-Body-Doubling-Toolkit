import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { toStepTitles } from "./TaskSteps.jsx";

const key = (id) => `pinku-keep-whole-${id}`;
const wasDismissed = (id) => {
  try { return localStorage.getItem(key(id)) === "1"; } catch { return false; }
};

// Offers to split a task that came from a long-term goal into smaller steps.
export default function LongGoalBreakdown({ task, onPreview, onSave }) {
  const [dismissed, setDismissed] = useState(() => wasDismissed(task.id));
  const [mode, setMode] = useState("ask"); // ask, choose, loading, preview, manual
  const [steps, setSteps] = useState([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Only for a goal task that is still one untouched step.
  if (!task.fromLongGoal || task.completed || dismissed || task.done.length || task.steps.length > 1) return null;

  function dismiss() {
    try { localStorage.setItem(key(task.id), "1"); } catch { /* it just asks again next time */ }
    setDismissed(true);
  }

  async function preview() {
    setMode("loading");
    setError("");
    try {
      setSteps(await onPreview(task));
      setMode("preview");
    } catch (problem) {
      setError(problem.message);
      setMode("choose");
    }
  }

  async function save(titles) {
    if (!titles.length || saving) return;
    setSaving(true);
    // On failure the app shows the error and this box stays for another try.
    if (await onSave(task, titles)) dismiss();
    setSaving(false);
  }

  return (
    <div className="manual-offer goal-breakdown" role="group" aria-label={`Break down ${task.title} into steps`}>
      <span>This task is from your long-term goals. Want to break it down into steps?</span>
      {mode === "ask" && <span className="goal-breakdown-actions">
        <button type="button" onClick={() => setMode("choose")}>Yes</button>
        <button type="button" onClick={dismiss}>No thanks</button>
      </span>}
      {mode === "choose" && <span className="goal-breakdown-actions">
        <button type="button" onClick={preview}>Break it down for me</button>
        <button type="button" onClick={() => setMode("manual")}>Write my own</button>
        <button type="button" onClick={dismiss}>No thanks</button>
      </span>}
      {mode === "loading" && <p role="status"><LoaderCircle size={18} className="loading-spinner" /> Pinku is breaking this task into steps…</p>}
      {mode === "preview" && <div className="step-preview">
        <ol>{steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}</ol>
        <span className="goal-breakdown-actions">
          <button type="button" disabled={saving} onClick={() => save(steps)}>Use these steps</button>
          <button type="button" disabled={saving} onClick={preview}>Try again</button>
          <button type="button" disabled={saving} onClick={() => setMode("manual")}>Write my own</button>
        </span>
      </div>}
      {mode === "manual" && <form style={{ width: "100%" }} onSubmit={(event) => { event.preventDefault(); save(toStepTitles(text)); }}>
        <textarea autoFocus aria-label="Your own steps, one per line" placeholder="One tiny step per line" rows={4} value={text} onChange={(event) => setText(event.target.value)} />
        <span className="goal-breakdown-actions">
          <button type="submit" disabled={saving || !toStepTitles(text).length}>Save my steps</button>
          <button type="button" onClick={() => setMode("choose")}>Back</button>
        </span>
      </form>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
