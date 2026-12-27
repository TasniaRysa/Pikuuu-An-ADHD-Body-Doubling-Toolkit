import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, CheckCheck, ChevronsRight, Pause, PictureInPicture2, Play, SkipForward, Heart } from "lucide-react";
import PinkuFace from "./PinkuFace.jsx";
import { IMAGES } from "./rewardFlight.js";

export const PINKU_MESSAGES = [
  "You're doing great!",
  "I like your consistency.",
  "One tiny step still counts.",
  "I'm right here with you.",
  "Starting was the hard part, and you did it.",
  "Slow is perfectly fine.",
  "Look at you, showing up!",
  "No rush. Just the next little thing.",
  "You're allowed to do it imperfectly.",
  "I'm proud of you for trying.",
];

const MESSAGE_EVERY = 3 * 60 * 1000; // while the timer runs
const MESSAGE_FOR = 8 * 1000;
const REWARD_FOR = 1500;
const isDesktop = navigator.userAgent.includes("Electron");
// The desktop app sets pinkuAppOpen (electron.cjs); browsers report it through visibility.
const appIsOpen = () => window.pinkuAppOpen ?? document.visibilityState === "visible";

export default function PinkuBar({ task, stepIndex, time, running, expired, canSkipTask, onStepDone, onSkipStep, onTaskDone, onSkipTask, onToggleTimer, onExtend, onOpenBuddy, onCheer }) {
  const [message, setMessage] = useState("");
  const [position, setPosition] = useState(null); // null = default spot from the stylesheet
  const nextMessage = useRef(0);
  const drag = useRef(null);
  const [popup, setPopup] = useState(null); // separate always-on-top window
  const canPopOut = isDesktop || "documentPictureInPicture" in window;
  const floating = useRef(null); // the popup, readable from timers
  floating.current = popup;
  const [reward, setReward] = useState(null);
  const [finished, setFinished] = useState(null); // after a task: "reward", then "ask"

  // In the floating window a reward just pops up where it is.
  useEffect(() => {
    const show = (event) => {
      if (!floating.current) return;
      setReward({ type: event.detail, id: Date.now() });
      // Only ask to go back when the app window is not open.
      if (event.detail === "diamond" && !appIsOpen()) setFinished("reward");
    };
    const dismiss = () => { if (appIsOpen()) setFinished(null); }; // came back to the app
    window.addEventListener("pinku-reward", show);
    window.addEventListener("pinku-app-window", dismiss);
    document.addEventListener("visibilitychange", dismiss);
    return () => {
      window.removeEventListener("pinku-reward", show);
      window.removeEventListener("pinku-app-window", dismiss);
      document.removeEventListener("visibilitychange", dismiss);
    };
  }, []);

  useEffect(() => {
    if (!reward) return undefined;
    const timeout = window.setTimeout(() => setReward(null), REWARD_FOR);
    return () => window.clearTimeout(timeout);
  }, [reward]);

  useEffect(() => {
    if (finished !== "reward") return undefined;
    const timeout = window.setTimeout(() => setFinished("ask"), REWARD_FOR);
    return () => window.clearTimeout(timeout);
  }, [finished]);

  // Closing the floating window also drops an unanswered question.
  useEffect(() => {
    if (!popup) setFinished(null);
  }, [popup]);

  useEffect(() => () => popup?.close(), [popup]);

  // With nothing left to do, close the floating window once the question is answered.
  useEffect(() => {
    if (task || finished || !popup) return;
    popup.close();
    setPopup(null);
  }, [task, finished, popup]);

  async function popOut() {
    try {
      const pip = isDesktop
        ? window.open("", "pinku-bar") // window options are set in electron.cjs
        : await window.documentPictureInPicture.requestWindow({ width: 680, height: 72, preferInitialWindowPlacement: true });
      document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => pip.document.head.appendChild(node.cloneNode(true)));
      pip.document.body.className = "floating-bar-window";
      pip.addEventListener("pagehide", () => setPopup(null));
      setPopup(pip);
    } catch {
      setMessage("Couldn't open the floating window. Try again.");
    }
  }
  // Desktop app: float the bar as soon as there is a task.
  useEffect(() => {
    if (isDesktop && task && !popup) popOut();
  }, [Boolean(task)]);

  const hasStep = stepIndex >= 0;
  const step = hasStep ? task.steps[stepIndex] : task?.steps.length ? "All tiny steps done!" : "No tiny steps yet.";

  function cheer() {
    const next = PINKU_MESSAGES[nextMessage.current % PINKU_MESSAGES.length];
    setMessage(next);
    nextMessage.current += 1;
    // When the bar is in its own window, the main window says it too.
    if (floating.current) onCheer?.(next);
  }

  useEffect(() => {
    if (!running) return undefined;
    const interval = window.setInterval(cheer, MESSAGE_EVERY);
    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!message) return undefined;
    const timeout = window.setTimeout(() => setMessage(""), MESSAGE_FOR);
    return () => window.clearTimeout(timeout);
  }, [message]);

  // Drag the bar by any part that isn't a button.
  function startDrag(event) {
    if (popup || event.button !== 0 || event.target.closest("button")) return;
    const box = event.currentTarget.getBoundingClientRect();
    drag.current = { dx: event.clientX - box.left, dy: event.clientY - box.top, width: box.width, height: box.height };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function moveDrag(event) {
    if (!drag.current) return;
    const { dx, dy, width, height } = drag.current;
    const clamp = (value, max) => Math.min(Math.max(value, 0), Math.max(max, 0));
    setPosition({ x: clamp(event.clientX - dx, window.innerWidth - width), y: clamp(event.clientY - dy, window.innerHeight - height) });
  }

  const stopDrag = () => { drag.current = null; };

  if (!task && !finished) return null;

  const question = (
    <aside className="floating-bar" aria-label="Pinku floating bar">
      <PinkuFace className="floating-bar-mascot" />
      <div className="floating-bar-ask" role="alertdialog" aria-label="Task done">
        <strong>{finished === "ask" ? "Task done! Go back to the app?" : "Task done!"}</strong>
        {finished === "ask" && <>
          <button type="button" onClick={() => { onOpenBuddy(); setFinished(null); }}>Yes</button>
          <button type="button" onClick={() => setFinished(null)}>Not now</button>
        </>}
      </div>
      {reward && <img key={reward.id} className="bar-reward-pop" src={IMAGES[reward.type]} alt={`You earned a ${reward.type}`} />}
    </aside>
  );

  const bar = task && (
    <aside className="floating-bar" data-tour="floating-bar" aria-label="Pinku floating bar" style={position && !popup ? { left: position.x, top: position.y, transform: "none" } : undefined} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag}>
      <PinkuFace className="floating-bar-mascot" />
      <div className="floating-bar-text">
        <strong title={task.title}>{task.title}</strong>
        <span title={step}>{step}</span>
      </div>
      <div className="floating-bar-group" role="group" aria-label="Current step">
        <small>Step</small>
        <button type="button" aria-label="Step done" title="Step done" disabled={!hasStep} onClick={() => { onStepDone(); cheer(); }}><Check size={16} /></button>
        <button type="button" aria-label="Skip step" title="Skip step" disabled={!hasStep} onClick={() => { onSkipStep(); cheer(); }}><SkipForward size={16} /></button>
      </div>
      <div className="floating-bar-group" role="group" aria-label="Whole task">
        <small>Task</small>
        <button type="button" aria-label="Task done" title="Whole task done" onClick={() => { onTaskDone(); cheer(); }}><CheckCheck size={16} /></button>
        <button type="button" aria-label="Skip task" title="Skip to the next task" disabled={!canSkipTask} onClick={onSkipTask}><ChevronsRight size={16} /></button>
      </div>
      <div className="floating-bar-group">
        <time>{time}</time>
        {expired
          ? <button type="button" className="floating-bar-extend" onClick={onExtend}>+10 min</button>
          : <button type="button" aria-label={running ? "Pause bar timer" : "Start bar timer"} title={running ? "Pause timer" : "Start timer"} onClick={onToggleTimer}>{running ? <Pause size={16} /> : <Play size={16} />}</button>}
      </div>
      <button type="button" aria-label="Open body doubling window" title="Go to body doubling" onClick={onOpenBuddy}><Heart size={16} /></button>
      {canPopOut && !popup && <button data-tour="float-button" type="button" aria-label="Float over other apps" title="Float over other apps" onClick={popOut}><PictureInPicture2 size={16} /></button>}
      {popup && reward && <img key={reward.id} className="bar-reward-pop" src={IMAGES[reward.type]} alt={`You earned a ${reward.type}`} />}
      {message && <p className="floating-bar-message" role="status">{message}</p>}
    </aside>
  );

  const content = popup && finished ? question : bar;
  return popup ? createPortal(content, popup.document.body) : content || null;
}