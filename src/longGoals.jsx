import { useEffect, useState } from "react";
import { Check, Plus, Sparkles, Trash2, X } from "lucide-react";
import { flyReward } from "./rewardFlight.js";

const today = () => new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD

// Treasure chest of diamonds and coins, drawn in Pinku's colours.
function Chest() {
  const gems = [[62, 96], [86, 88], [112, 92], [138, 86], [158, 97], [100, 101], [127, 102]];
  return (
    <svg className="goal-chest" viewBox="0 0 220 190" role="img" aria-label="Chest full of diamonds and coins">
      <path d="M32 82 V46 Q34 14 76 12 H158 Q190 16 190 50 V70 Z" fill="#c96a9d" stroke="#65304d" strokeWidth="7" strokeLinejoin="round" />
      <path d="M44 40 H180 M38 58 H186" stroke="#a84678" strokeWidth="4" />
      <path d="M34 82 L48 62 H178 L190 70 L188 108 H34 Z" fill="#48263f" />
      {gems.map(([x, y]) => <path key={`${x}-${y}`} d={`M${x - 15} ${y} l7 -11 h16 l7 11 -15 19 z`} fill="#e9b8f2" stroke="#9a5bb0" strokeWidth="2.5" strokeLinejoin="round" />)}
      {[[48, 108], [72, 112], [152, 111], [176, 107], [113, 113]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="11" fill="#f4d29c" stroke="#c99452" strokeWidth="3" />)}
      <path d="M28 112 H192 L186 168 H34 Z" fill="#d579a8" stroke="#65304d" strokeWidth="7" strokeLinejoin="round" />
      <path d="M36 134 H185 M38 152 H183" stroke="#a84678" strokeWidth="4" />
      <path d="M48 115 V167 M172 115 V167" stroke="#65304d" strokeWidth="10" />
      <rect x="98" y="118" width="24" height="28" rx="7" fill="#f4d29c" stroke="#65304d" strokeWidth="4" />
      <path d="M44 172 v10 M176 172 v10" stroke="#65304d" strokeWidth="12" strokeLinecap="round" />
      <path d="M126 70 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4 z" fill="#fff" />
    </svg>
  );
}

const KINDS = { once: "Once", daily: "Daily", weekly: "Weekly" };
const toItem = ({ _id, title, kind, total, from, to }) => ({ _id, title, kind, total, from, to });

// Today's share of a counted item, worked out the same way as the server does it.
function todaysShare(item, deadline) {
  if (item.taskId && item.taskDay === today()) return item.taskAmount;
  if (!item.total || !deadline || deadline < today()) return "…";
  const daysLeft = Math.round((Date.parse(deadline) - Date.parse(today())) / 86400000) + 1;
  return Math.ceil((item.total - (item.amount ?? 0)) / daysLeft);
}

function KindSelect({ value, onChange, label }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
      {Object.entries(KINDS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  );
}

function GoalCard({ goal, call, onChange }) {
  const open = goal.checkpoints.filter((item) => !item.completed);
  const [draft, setDraft] = useState(null); // null = not editing
  const [newTitle, setNewTitle] = useState("");
  const [newKind, setNewKind] = useState("once");
  const [deadline, setDeadline] = useState(goal.deadline ?? "");
  const [answers, setAnswers] = useState(goal.answers ?? []);
  const [busy, setBusy] = useState(false);

  async function run(action) {
    setBusy(true);
    await onChange(action);
    setBusy(false);
  }
  const save = (items) => run(() => call(`/${goal._id}/checkpoints`, "PUT", { items }));
  const edit = (index, changes) => setDraft(draft.map((item, i) => i === index ? { ...item, ...changes } : item));

  // Countable items fill the bar by amount; a dated routine fills it by days done.
  const counted = goal.checkpoints.find((item) => item.total);
  const days = goal.deadline && goal.startDay && goal.checkpoints.some((item) => item.kind === "daily")
    ? Math.round((Date.parse(goal.deadline) - Date.parse(goal.startDay)) / 86400000) + 1 : 0;
  const [value, max, label] = counted ? [counted.amount, counted.total, `${counted.amount} of ${counted.total} counted`]
    : days ? [goal.doneDays.length, days, `${goal.doneDays.length} of ${days} days done`]
    : [goal.checkpoints.length - open.length, goal.checkpoints.length, `${goal.checkpoints.length - open.length} of ${goal.checkpoints.length} done`];
  const status = goal.completed ? (goal.reward?.diamonds ? "Finished. Chest earned!" : "Deadline passed.")
    : goal.approved ? `${label}${goal.deadline ? `, due ${goal.deadline}` : ""}. Today’s items are in your tasks.`
    : "Not in your daily plan yet.";

  return (
    <article className="goal-card">
      <header>
        <h2>{goal.title}</h2>
        <button type="button" className="goal-icon" aria-label={`Delete ${goal.title}`} onClick={() => run(() => call(`/${goal._id}`, "DELETE"))}><Trash2 size={15} /></button>
      </header>
      {goal.approved && <progress value={value} max={max || 1} aria-label={label} />}
      <p className="goal-status">{status}</p>

      {!goal.approved && <div className="goal-edit">
        <label>Deadline <input type="date" min={today()} value={deadline} onChange={(event) => setDeadline(event.target.value)} /></label>
        {goal.questions?.map((question, index) => (
          <label key={question}>{question}
            <input value={answers[index] ?? ""} maxLength={1000} onChange={(event) => setAnswers(goal.questions.map((_, i) => i === index ? event.target.value : answers[i] ?? ""))} />
          </label>
        ))}
        {goal.questions?.length > 0 && !deadline && <p className="goal-status">Pick a deadline to build your plan.</p>}
        <div className="goal-actions">
          {goal.questions?.length
            ? <button type="button" className="goal-soft" disabled={busy || !deadline} onClick={() => run(() => call(`/${goal._id}/plan`, "POST", { day: today(), deadline, answers }))}><Sparkles size={14} /> {busy ? "Working…" : "Build my plan"}</button>
            : <button type="button" className="goal-soft" disabled={busy} onClick={() => run(() => call(`/${goal._id}/questions`, "POST", {}))}><Sparkles size={14} /> {busy ? "Working…" : "Plan with AI"}</button>}
        </div>
      </div>}

      {draft === null ? (
        <ul>
          {goal.checkpoints.map((item) => (
            <li key={item._id} className={item.completed ? "is-done" : ""}>
              {item.completed && <Check size={14} />}
              <span className="goal-kind">{KINDS[item.kind]}</span>
              {item.title.replaceAll("{n}", item.completed ? "…" : todaysShare(item, goal.approved ? goal.deadline : deadline))}{item.total ? ` (${item.amount}/${item.total})` : ""}
            </li>
          ))}
        </ul>
      ) : (
        <div className="goal-edit">
          {draft.map((item, index) => (
            <div key={item._id ?? index}>
              <KindSelect label={`Repeat for item ${index + 1}`} value={item.kind} onChange={(kind) => edit(index, { kind })} />
              <input aria-label={`Plan item ${index + 1}`} value={item.title} maxLength={240} onChange={(event) => edit(index, { title: event.target.value })} />
              {item.kind === "daily" && <input className="goal-total" type="number" min="1" aria-label={`Total for item ${index + 1}`} placeholder="Total" value={item.total ?? ""} onChange={(event) => edit(index, { total: Number(event.target.value) || null })} />}
              <button type="button" className="goal-icon" aria-label={`Remove item ${index + 1}`} onClick={() => setDraft(draft.filter((_, i) => i !== index))}><X size={15} /></button>
            </div>
          ))}
          <p className="goal-status">For countable goals, set a total and write {"{n}"} where today’s amount goes.</p>
          <div className="goal-actions">
            <button type="button" className="goal-soft" onClick={() => { save(draft.filter((item) => item.title.trim())); setDraft(null); }}>Save plan</button>
            <button type="button" className="goal-soft" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </div>
      )}

      {!goal.completed && draft === null && <>
        <form className="goal-add" onSubmit={(event) => { event.preventDefault(); if (newTitle.trim()) { save([...open.map(toItem), { title: newTitle.trim(), kind: newKind }]); setNewTitle(""); } }}>
          <KindSelect label="How often" value={newKind} onChange={setNewKind} />
          <input aria-label="New plan item" placeholder="Add your own" value={newTitle} maxLength={240} onChange={(event) => setNewTitle(event.target.value)} />
          <button type="submit" className="goal-soft" disabled={busy}><Plus size={14} /> Add</button>
        </form>
        <div className="goal-actions">
          {open.length > 0 && <button type="button" className="goal-soft" onClick={() => setDraft(open.map(toItem))}>Edit</button>}
          {!goal.approved && open.length > 0 && <button type="button" className="primary-button" disabled={busy} onClick={() => run(() => call(`/${goal._id}/approve`, "POST", { day: today(), deadline }))}>Add to my daily plan</button>}
        </div>
      </>}
    </article>
  );
}

// Stays mounted on every screen so daily checkpoints and the chest work anywhere.
export default function LongGoals({ visible, ready, finishedKey, call, onPlanChange }) {
  const [goals, setGoals] = useState([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  async function sync() {
    try {
      const result = await call("/sync", "POST", { day: today() });
      setGoals(result?.goals ?? []);
      setError("");
      if (result?.added || result?.removed || result?.tagged || result?.rewarded) await onPlanChange();
    } catch (problem) {
      setError(problem.message);
    }
  }

  // On load, whenever a task gets finished, and every 10 minutes (to catch a new day).
  useEffect(() => {
    if (!ready) return undefined;
    sync();
    const interval = window.setInterval(sync, 10 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [ready, finishedKey]);

  async function change(action) {
    try {
      await action();
      await sync();
    } catch (problem) {
      setError(problem.message);
    }
  }

  const chest = goals.find((goal) => goal.completed && !goal.chestSeen);

  // A newly finished target sends its crest to the rewards tab.
  useEffect(() => {
    if (chest) flyReward("crest");
  }, [chest?._id]);

  return <>
    {visible && (
      <section className="content-view goals-view" aria-label="Long-term targets">
        <div className="view-heading"><div><h1>Long-term targets</h1><p>Big things, one day at a time.</p></div></div>
        <form className="goal-add goal-new" onSubmit={(event) => { event.preventDefault(); if (title.trim()) { change(() => call("", "POST", { title: title.trim() })); setTitle(""); } }}>
          <input aria-label="New long-term target" placeholder="What do you want to get done?" value={title} maxLength={240} onChange={(event) => setTitle(event.target.value)} />
          <button type="submit" className="primary-button"><Plus size={16} /> Add target</button>
        </form>
        {error && <p className="goal-error" role="alert">{error}</p>}
        {!goals.length && <p className="goal-status">No targets yet. Name one above.</p>}
        {goals.map((goal) => <GoalCard key={goal._id} goal={goal} call={call} onChange={change} />)}
      </section>
    )}
    {chest && (
      <div className="goal-overlay">
        <section role="dialog" aria-modal="true" aria-label="Target finished" className="goal-reward">
          <Chest />
          <h2>You finished “{chest.title}”!</h2>
          <p>{chest.reward.diamonds} diamonds and {chest.reward.coins} coins are yours.</p>
          <button type="button" className="primary-button" onClick={() => change(() => call(`/${chest._id}/seen`, "POST", {}))}>Collect</button>
        </section>
      </div>
    )}
  </>;
}