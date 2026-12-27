import { useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import LongGoalBreakdown from "./LongGoalBreakdown.jsx";

const PREVIEW_COUNT = 3;

export const toStepTitles = (text) => text.split("\n").map((line) => line.trim()).filter(Boolean);

export default function TaskSteps({ task, onComplete, onSkip, onEdit, onDelete, onAdd, onReplace, onDeleteTask, onPreview }) {
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editValue, setEditValue] = useState("");
  const [adding, setAdding] = useState(false);
  const [newStep, setNewStep] = useState("");
  const [manual, setManual] = useState(false);
  const [manualText, setManualText] = useState("");

  // The short view starts at the first unfinished step.
  const firstOpen = task.steps.findIndex((_, index) => !task.done.includes(index));
  const lastStart = Math.max(0, task.steps.length - PREVIEW_COUNT);
  const start = showAll ? 0 : firstOpen < 0 ? lastStart : Math.min(firstOpen, lastStart);
  const end = showAll ? task.steps.length : start + PREVIEW_COUNT;

  const madeBy = task.stepsSource === "ai" ? "The small steps are made by AI."
    : "The small steps were made automatically.";

  async function saveEdit(index) {
    const value = editValue.trim();
    setEditing(null);
    if (value && value !== task.steps[index]) await onEdit(index, value);
  }

  async function submitNewStep(event) {
    event.preventDefault();
    const value = newStep.trim();
    if (!value || !(await onAdd(value))) return;
    setNewStep("");
    setAdding(false);
    setShowAll(true);
  }

  async function submitManual(event) {
    event.preventDefault();
    const titles = toStepTitles(manualText);
    if (!titles.length || !(await onReplace(titles))) return;
    setManualText("");
    setManual(false);
  }

  return (
    <div className="task-steps">
      <LongGoalBreakdown task={task} onPreview={onPreview} onSave={(_, titles) => onReplace(titles)} />
      {!task.completed && task.stepsSource !== "manual" && <div className="manual-offer">
        <span>{madeBy} Want to break the task down manually?</span>
        <button type="button" aria-label={`Break down ${task.title} manually`} aria-expanded={manual} onClick={() => setManual((value) => !value)}>{manual ? "Cancel" : "Yes"}</button>
        {manual && <form onSubmit={submitManual} style={{ width: "100%" }}>
          <textarea autoFocus aria-label="Your own steps, one per line" placeholder="One tiny step per line. These replace the unfinished steps." rows={4} value={manualText} onChange={(event) => setManualText(event.target.value)} />
          <div className="step-form"><button type="submit">Save my steps</button></div>
        </form>}
      </div>}

      {task.steps.slice(start, end).map((step, offset) => {
        const index = start + offset;
        const done = task.done.includes(index);
        return <div className={`task-step-row ${done ? "step-done" : ""}`} key={task.stepIds?.[index] ?? `${index}-${step}`}>
          <button className="step-check" aria-label={done ? `${step} completed` : `Complete step: ${step}`} disabled={done || task.completed} onClick={() => onComplete(index)}>{done && <Check size={12} />}</button>
          {editing === index
            ? <input aria-label="Edit tiny step" autoFocus maxLength={240} value={editValue} onChange={(event) => setEditValue(event.target.value)} onBlur={() => saveEdit(index)} onKeyDown={(event) => { if (event.key === "Enter") saveEdit(index); if (event.key === "Escape") setEditing(null); }} />
            : <span className="step-edit">{step}</span>}
          {!task.completed && editing !== index && <span className="step-actions" role="group" aria-label="Step actions">
            {!done && <button type="button" onClick={() => onSkip(index)}>Skip</button>}
            <button type="button" aria-label={`Edit step: ${step}`} onClick={() => { setEditing(index); setEditValue(step); }}>Edit</button>
            <button type="button" className="step-delete-action" aria-label={`Delete step: ${step}`} onClick={() => onDelete(index)}>Delete</button>
          </span>}
        </div>;
      })}

      {task.steps.length > PREVIEW_COUNT && <button type="button" className="show-steps" aria-expanded={showAll} onClick={() => setShowAll((value) => !value)}>
        {showAll ? "Show fewer steps" : `Show all steps (${task.steps.length})`}
      </button>}

      <div className="step-footer">
        {!task.completed && (adding
          ? <form className="step-form" onSubmit={submitNewStep}>
            <input autoFocus aria-label="New step" maxLength={240} placeholder="Another tiny step" value={newStep} onChange={(event) => setNewStep(event.target.value)} />
            <button type="submit">Add</button>
            <button type="button" onClick={() => { setAdding(false); setNewStep(""); }}>Cancel</button>
          </form>
          : <button type="button" className="add-step" aria-label={`Add a step to ${task.title}`} onClick={() => setAdding(true)}><Plus size={14} /> Add step</button>)}
        <button type="button" className="delete-task" aria-label={`Delete task ${task.title}`} onClick={onDeleteTask}><Trash2 size={14} /> Delete task</button>
      </div>
    </div>
  );
}