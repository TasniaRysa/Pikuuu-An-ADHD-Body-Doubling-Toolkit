import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import PinkuFace from "./PinkuFace.jsx";

const TOUR_STEPS = [
  {
    target: "[data-tour='work-screen']",
    view: "work",
    title: "Work with Pinku",
    message: "This is your body-doubling space. Pick one tiny step, work alongside me, and use the gentle timer whenever it helps.",
  },
  {
    target: "[data-tour='float-button'], [data-tour='floating-bar'], [data-tour='header-timer']",
    view: "work",
    title: "Take Pinku with you",
    message: "Once you have a task, the floating bar keeps your step and timer handy. Tap its picture button to keep it on top while you use other apps.",
  },
  {
    target: "[data-tour='nav-tasks']",
    view: "tasks",
    title: "Your task list",
    message: "Add tasks, set a priority or deadline, and break big jobs into tiny steps. Skip, edit, or add steps whenever your plan needs to change.",
  },
  {
    target: "[data-tour='nav-daily']",
    view: "daily",
    title: "Daily tasks",
    message: "Add a routine once and Pinku will put it on your task list every day, so you don’t have to remember to add it again.",
  },
  {
    target: "[data-tour='nav-goals']",
    view: "goals",
    title: "Long-term goals",
    message: "Add a bigger goal and Pinku can break it into daily tasks. You can change the plan and break those tasks down even further.",
  },
  {
    target: "[data-tour='coin-card']",
    view: "stats",
    title: "Coins and diamonds",
    message: "Earn a coin for each tiny step you finish or skip. Finish a whole task to earn a diamond star. Long-term goal rewards can add more treasures, too.",
  },
];

export default function FeatureTour({ onComplete, onNavigate }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlight, setSpotlight] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef(null);
  const nextButton = useRef(null);
  const step = TOUR_STEPS[stepIndex];

  useEffect(() => {
    const updateSpotlight = () => {
      const target = document.querySelector(step.target);
      if (!target) {
        setSpotlight(null);
        return;
      }
      const bounds = target.getBoundingClientRect();
      setSpotlight({
        left: bounds.left - 8,
        top: bounds.top - 8,
        width: bounds.width + 16,
        height: bounds.height + 16,
      });
    };
    updateSpotlight();
    window.addEventListener("resize", updateSpotlight);
    window.addEventListener("scroll", updateSpotlight, true);
    return () => {
      window.removeEventListener("resize", updateSpotlight);
      window.removeEventListener("scroll", updateSpotlight, true);
    };
  }, [step]);

  useEffect(() => {
    nextButton.current?.focus();
    const handleEscape = (event) => {
      if (event.key === "Escape" && !saving) void finishTour();
      if (event.key === "Tab") {
        const buttons = dialog.current?.querySelectorAll("button:not(:disabled)");
        if (!buttons?.length) return;
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [saving, stepIndex]);

  async function finishTour() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await onComplete();
    } catch (problem) {
      setError(problem.message);
      setSaving(false);
    }
  }

  async function advance() {
    if (stepIndex === TOUR_STEPS.length - 1) {
      await finishTour();
      return;
    }
    const nextIndex = stepIndex + 1;
    onNavigate(TOUR_STEPS[nextIndex].view);
    setStepIndex(nextIndex);
    setError("");
  }

  return (
    <div className="feature-tour">
      {spotlight && <div className="tour-spotlight" style={spotlight} aria-hidden="true" />}
      <section ref={dialog} className="tour-dialog" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-message">
        <PinkuFace className="tour-mascot" label="Piku, your tour guide" />
        <div className="tour-copy">
          <span className="tour-progress">A little tour · {stepIndex + 1} of {TOUR_STEPS.length}</span>
          <h2 id="tour-title">{step.title}</h2>
          <p id="tour-message">{step.message}</p>
          {error && <p className="tour-error" role="alert">{error}</p>}
          <div className="tour-actions">
            <button type="button" className="tour-skip" disabled={saving} onClick={finishTour}>Skip tour</button>
            <button ref={nextButton} type="button" className="tour-next" disabled={saving} onClick={advance}>
              {saving ? "Saving…" : stepIndex === TOUR_STEPS.length - 1 ? <><Check size={18} /> OK, got it</> : <>OK <ChevronRight size={18} /></>}
            </button>
          </div>
        </div>
        <span className="tour-tail" aria-hidden="true" />
      </section>
    </div>
  );
}
