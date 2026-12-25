import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, Check, CheckCircle2, Clock3, Coins, Gem, Heart, ListTodo,
  Pause, Play, Plus, Sparkles, X,
} from "lucide-react";
import mascot from "../assets/character_polished.png";

const starterTasks = [
  {
    id: 1,
    title: "Work on the project proposal",
    duration: 25,
    deadline: "Today, 4:00 PM",
    deadlineOrder: 1,
    priority: "High",
    steps: ["Open the project folder", "Read the brief once", "Write one messy sentence"],
    done: [0],
    completed: false,
  },
  {
    id: 2,
    title: "Tidy my desk (just a little)",
    duration: 15,
    deadline: "No deadline",
    deadlineOrder: Number.MAX_SAFE_INTEGER,
    priority: "Normal",
    steps: ["Pick up one cup", "Put one thing back", "Take a tiny stretch"],
    done: [],
    completed: false,
  },
  {
    id: 3,
    title: "Reply to Maya's message",
    duration: 10,
    deadline: "Tomorrow",
    deadlineOrder: 2,
    priority: "Normal",
    steps: ["Open the chat", "Think of one kind reply", "Press send"],
    done: [0, 1, 2],
    completed: true,
  },
];

const timeLabel = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function App() {
  const [view, setView] = useState("work");
  const [tasks, setTasks] = useState(starterTasks);
  const [activeId, setActiveId] = useState(1);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [expired, setExpired] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftMinutes, setDraftMinutes] = useState("20");
  const [draftDeadline, setDraftDeadline] = useState("");
  const [editing, setEditing] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [message, setMessage] = useState("");

  const ordered = useMemo(
    () => [...tasks].sort((a, b) => Number(a.completed) - Number(b.completed) || a.deadlineOrder - b.deadlineOrder || a.id - b.id),
    [tasks],
  );
  const activeTask = tasks.find((task) => task.id === activeId && !task.completed)
    ?? ordered.find((task) => !task.completed)
    ?? tasks[0];
  const stepIndex = activeTask?.steps.findIndex((_, i) => !activeTask.done.includes(i)) ?? -1;
  const coins = tasks.reduce((sum, task) => sum + task.done.length, 0);
  const stars = tasks.filter((task) => task.completed).length;

  useEffect(() => {
    if (!running || remaining <= 0) return undefined;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running, remaining]);

  useEffect(() => {
    if (remaining === 0 && !expired) {
      setRunning(false);
      setExpired(true);
    }
  }, [remaining, expired]);

  function chooseTask(task) {
    if (task.completed) return;
    setActiveId(task.id);
    setRemaining(task.duration * 60);
    setRunning(false);
  }

  function finishStep(task, index) {
    if (task.done.includes(index)) return;
    setTasks((list) => list.map((item) => item.id === task.id ? { ...item, done: [...item.done, index] } : item));
    setMessage("Tiny step done — you earned a coin!");
  }

  function finishTask(task) {
    setTasks((list) => list.map((item) => item.id === task.id
      ? { ...item, completed: true, done: item.steps.map((_, i) => i) }
      : item));
    setRunning(false);
    setMessage("Full task finished — a diamond star for you!");
  }

  function addTask(event) {
    event.preventDefault();
    const title = draftTitle.trim();
    if (!title) return;
    const duration = Math.max(1, Number(draftMinutes) || 20);
    const date = draftDeadline ? new Date(draftDeadline) : null;
    const id = Math.max(...tasks.map((task) => task.id), 0) + 1;
    const task = {
      id, title, duration,
      deadline: date ? date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "No deadline",
      deadlineOrder: date?.getTime() ?? Number.MAX_SAFE_INTEGER,
      priority: "Normal",
      steps: ["Open the thing you need", "Do the tiniest first bit", "Take a breath and check in"],
      done: [],
      completed: false,
    };
    setTasks((list) => [...list, task]);
    setActiveId(id);
    setRemaining(duration * 60);
    setDraftTitle("");
    setDraftMinutes("20");
    setDraftDeadline("");
    setAdding(false);
    setMessage("Saved for later. You did the remembering part!");
  }

  function updatePriority(taskId, priority) {
    setTasks((list) => list.map((task) => task.id === taskId ? { ...task, priority } : task));
  }

  function saveEdit(taskId, index) {
    const value = editValue.trim();
    if (value) setTasks((list) => list.map((task) => task.id === taskId
      ? { ...task, steps: task.steps.map((step, i) => i === index ? value : step) }
      : task));
    setEditing(null);
  }

  function skipStep(task, index) {
    setTasks((list) => list.map((item) => item.id === task.id
      ? { ...item, done: [...new Set([...item.done, index])] }
      : item));
    setMessage("Step skipped. No guilt, just the next little thing.");
  }

  return (
    <main className="app">
      <nav className="rail" aria-label="Pinku sections">
        <div className="rail-brand" aria-label="Pinku"><Heart size={22} fill="currentColor" /></div>
        <div className="rail-actions">
          <button className={`rail-button ${view === "work" ? "selected" : ""}`} aria-label="Work with Pinku" title="Work with Pinku" aria-current={view === "work" ? "page" : undefined} onClick={() => setView("work")}><Heart size={22} /></button>
          <button className={`rail-button ${view === "tasks" ? "selected" : ""}`} aria-label="Task list" title="Task list" aria-current={view === "tasks" ? "page" : undefined} onClick={() => setView("tasks")}><ListTodo size={22} /></button>
          <button className={`rail-button ${view === "stats" ? "selected" : ""}`} aria-label="Stats" title="Stats" aria-current={view === "stats" ? "page" : undefined} onClick={() => setView("stats")}><BarChart3 size={22} /></button>
        </div>
        <div className="rail-bottom"><span className="rail-gem"><Gem size={18} /></span></div>
      </nav>

      <div className="app-content">
        <header className="topbar">
          <div className="wordmark"><span>Pinku</span><i>.</i><small>your gentle body-doubling space</small></div>
          <div className="header-timer"><span className={`timer-indicator ${running ? "active" : ""}`} /><span>FOCUS TIMER</span><strong>{timeLabel(remaining)}</strong></div>
        </header>

        {view === "work" && activeTask && (
          <section className="work-screen" aria-label="Work with Pinku">
            <header className="screen-heading">
              <span className="overline"><Sparkles size={14} /> YOUR BODY-DOUBLING BUDDY</span>
              <h1>We can start really, really small.</h1>
              <p>No rush. I’m right here with you.</p>
            </header>
            <div className="mascot-stage">
              <div className="stage-glow" />
              <div className="stage-orbit" />
              <span className="stage-star star-left">✦</span><span className="stage-star star-right">✧</span>
              <img src={mascot} className="hero-mascot" alt="Pinku, your body-doubling buddy" />
              <span className="presence-pill"><i /> HERE WITH YOU</span>
            </div>
            <section className="current-step">
              <div className="step-copy">
                <span className="overline">YOUR CURRENT TINY STEP</span>
                <h2>{stepIndex < 0 ? "You finished every tiny step!" : activeTask.steps[stepIndex]}</h2>
                <p>{stepIndex < 0 ? "You can mark the task done, or take a little break." : "That’s enough to begin. One small thing at a time."}</p>
                <div className="step-progress"><span><i style={{ width: `${Math.max(0, activeTask.done.length / activeTask.steps.length * 100)}%` }} /></span><small>{activeTask.done.length} of {activeTask.steps.length} tiny steps</small></div>
              </div>
              <div className="step-action">
                {stepIndex < 0
                  ? <button className="primary-button" onClick={() => finishTask(activeTask)}><Gem size={17} /> Finish task</button>
                  : <button className="primary-button" onClick={() => finishStep(activeTask, stepIndex)}><Check size={18} /> Done, next</button>}
                <small><Coins size={13} /> {stepIndex < 0 ? "Diamond star on task finish" : "You’ll earn a coin"}</small>
              </div>
            </section>
            <div className="work-controls">
              <button className="primary-button timer-button" onClick={() => setRunning((value) => !value)}>
                {running ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
                {running ? "Pause timer" : "Start my gentle timer"}
              </button>
              <span>A timer is a soft nudge, not a test.</span>
            </div>
            {expired && (
              <div className="modal-backdrop" role="presentation">
                <section className="extension-dialog" role="dialog" aria-modal="true" aria-labelledby="extension-title">
                  <button className="dialog-close" aria-label="Close" onClick={() => { setExpired(false); setRemaining(0); }}><X size={17} /></button>
                  <span className="dialog-heart">♡</span>
                  <h2 id="extension-title">Don’t worry, it happens.</h2>
                  <p>Add 10 more minutes to this task?</p>
                  <button className="primary-button" onClick={() => { setRemaining((value) => value + 600); setExpired(false); setRunning(true); }}>Yes, give me 10 more</button>
                </section>
              </div>
            )}
          </section>
        )}

        {view === "tasks" && (
          <section className="content-view" aria-label="Task list">
            <div className="view-heading">
              <div><span className="overline">YOUR LITTLE PLAN</span><h1>Tasks, at your pace</h1><p>Deadlines help sort things, but you’re in charge.</p></div>
              <button className="primary-button" onClick={() => setAdding((value) => !value)}><Plus size={17} /> Add a task</button>
            </div>
            {adding && <form className="add-form" onSubmit={addTask}>
              <label>What’s on your mind?<input autoFocus placeholder="Any task you want to remember…" value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} /></label>
              <label>Time needed (minutes)<input aria-label="Time needed in minutes" type="number" min="1" value={draftMinutes} onChange={(event) => setDraftMinutes(event.target.value)} /></label>
              <label>Real deadline (optional)<input aria-label="Real deadline" type="datetime-local" value={draftDeadline} onChange={(event) => setDraftDeadline(event.target.value)} /></label>
              <button className="primary-button" type="submit"><Plus size={16} /> Save task</button>
              <p><Heart size={13} /> Your timer is a gentle artificial deadline. No real deadline needed.</p>
            </form>}
            <div className="task-list">
              {ordered.map((task) => <article className={`task-row ${task.completed ? "task-finished" : ""}`} key={task.id}>
                <button className={`task-check ${task.completed ? "checked" : ""}`} aria-label={task.completed ? `${task.title} completed` : `Mark ${task.title} done`} disabled={task.completed} onClick={() => finishTask(task)}>{task.completed && <Check size={15} />}</button>
                <div className="task-details">
                  <button className="task-name" onClick={() => { chooseTask(task); setView("work"); }}>{task.title}</button>
                  <div className="task-metadata"><span><Clock3 size={13} /> {task.duration} min</span><span>{task.deadline}</span><span>{task.done.length}/{task.steps.length} steps</span></div>
                  <div className="task-steps">
                    {task.steps.map((step, index) => {
                      const done = task.done.includes(index);
                      const isEditing = editing?.taskId === task.id && editing?.index === index;
                      return <div className={`task-step-row ${done ? "step-done" : ""}`} key={`${task.id}-${index}`}>
                        <button className="step-check" aria-label={done ? `${step} completed` : `Complete step: ${step}`} disabled={done || task.completed} onClick={() => finishStep(task, index)}>{done && <Check size={12} />}</button>
                        {isEditing
                          ? <input aria-label="Edit tiny step" autoFocus value={editValue} onChange={(event) => setEditValue(event.target.value)} onBlur={() => saveEdit(task.id, index)} onKeyDown={(event) => { if (event.key === "Enter") saveEdit(task.id, index); if (event.key === "Escape") setEditing(null); }} />
                          : <button className="step-edit" disabled={task.completed} onClick={() => { setEditing({ taskId: task.id, index }); setEditValue(step); }}>{step}</button>}
                        {!done && !task.completed && <button className="skip-step" onClick={() => skipStep(task, index)}>Skip</button>}
                      </div>;
                    })}
                  </div>
                </div>
                <div className="task-side">
                  <span className="deadline-chip">{task.deadline}</span>
                  <label className="priority-label">Priority<select aria-label={`Priority for ${task.title}`} disabled={task.completed} value={task.priority} onChange={(event) => updatePriority(task.id, event.target.value)}><option>High</option><option>Normal</option><option>Low</option></select></label>
                  {!task.completed && <button className="choose-task" onClick={() => { chooseTask(task); setView("work"); }}>Work with Pinku <span>→</span></button>}
                  {task.completed && <span className="earned-star"><Gem size={14} /> Diamond star earned</span>}
                </div>
              </article>)}
            </div>
          </section>
        )}

        {view === "stats" && (
          <section className="content-view stats-view" aria-label="Stats">
            <div className="view-heading"><div><span className="overline">YOUR LITTLE WINS</span><h1>Look at you go!</h1><p>Every step counts, even the tiny ones.</p></div><Sparkles className="stats-sparkle" size={28} /></div>
            <div className="stats-grid">
              <article className="stat-card"><span className="stat-icon coin-icon"><Coins size={22} /></span><strong>{coins}</strong><h2>Tiny-step coins</h2><p>One for every little step you completed or skipped.</p></article>
              <article className="stat-card"><span className="stat-icon gem-icon"><Gem size={22} /></span><strong>{stars}</strong><h2>Diamond stars</h2><p>One for each task you finished. Look at that!</p></article>
              <article className="stat-card streak-card"><span className="stat-icon heart-icon"><Heart size={22} /></span><strong>2 days</strong><h2>Gentle streak</h2><p>You showed up for yourself. That matters.</p><div className="streak-dots"><i /><i /><i /><i /><i /><i /><i /></div></article>
            </div>
            <section className="stats-note"><img src={mascot} alt="" /><p><strong>Consistency isn’t perfection.</strong><br />Coming back is part of the practice.</p></section>
          </section>
        )}
        <div className="sr-only" role="status" aria-live="polite">{message}</div>
      </div>
    </main>
  );
}

export default App;
