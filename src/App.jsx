import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3, Bell, CalendarDays, Check, CheckCircle2, Clock3, Coins, Gem, Heart, ListTodo, LoaderCircle, Star,
  Pause, Play, Plus, Sparkles, X,
} from "lucide-react";
import mascot from "../assets/character_polished.png";
import PinkuFace from "./PinkuFace.jsx";
import TaskSteps, { toStepTitles } from "./TaskSteps.jsx";
import LongGoalBreakdown from "./LongGoalBreakdown.jsx";
import TimeSelect from "./TimeSelect.jsx";
import PinkuBar, { PINKU_MESSAGES } from "./PinkuBar.jsx";
import LongGoals from "./longGoals.jsx";
import FeatureTour from "./FeatureTour.jsx";
import { flyReward, rewardOrigin, IMAGES } from "./rewardFlight.js";

async function apiRequest(path, { method = "GET", body } = {}) {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    ...(body ? {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    } : {}),
  });
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Unable to complete your request.");
  return result;
}

function fromApiTask(task) {
  const deadlineDate = task.deadline ? new Date(task.deadline) : null;
  const legacyPriorityStars = task.priority === "High" ? 5 : task.priority === "Low" ? 1 : 3;
  return {
    id: task._id,
    title: task.title,
    duration: task.estimatedMinutes,
    deadline: deadlineDate
      ? deadlineDate.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
      : "No deadline",
    deadlineOrder: deadlineDate?.getTime() ?? Number.MAX_SAFE_INTEGER,
    priority: task.priority,
    priorityStars: task.priorityStars ?? legacyPriorityStars,
    stepIds: task.steps.map((step) => step._id),
    steps: task.steps.map((step) => step.title),
    stepsSource: task.stepsSource,
    fromLongGoal: task.fromLongGoal,
    done: task.steps.flatMap((step, index) => step.completed ? [index] : []),
    completed: task.completed,
  };
}

const starterTasks = [
  {
    id: 1,
    title: "Work on the project proposal",
    duration: 25,
    deadline: "Today, 4:00 PM",
    deadlineOrder: 1,
    priority: "High",
    priorityStars: 5,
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
    priorityStars: 3,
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
    priorityStars: 3,
    steps: ["Open the chat", "Think of one kind reply", "Press send"],
    done: [0, 1, 2],
    completed: true,
  },
];

function getGuestFallbackSteps(title) {
  const text = String(title ?? "").toLowerCase();
  if (/plant|garden|water|flower/.test(text)) return ["Gather the watering supplies", "Fill the watering can", "Water one plant"];
  if (/desk|tidy|clean|room|clutter/.test(text)) return ["Clear one small surface", "Put one item away", "Throw away or recycle one item"];
  if (/message|email|reply|text/.test(text)) return ["Open the message", "Write one short first sentence", "Review and press send"];
  if (/proposal|project|report|essay|writing|document/.test(text)) return ["Open the project file", "Read the task's first instruction", "Write one rough sentence"];
  if (/laundry|wash|clothes/.test(text)) return ["Gather one pile of clothes", "Start one laundry load", "Move the first load to dry"];
  if (/dish|kitchen|cook|meal/.test(text)) return ["Gather the items for this task", "Complete the first small part", "Clean or put away one item"];
  return ["Set out the item needed to begin", "Complete the smallest obvious first part", "Check whether the task is finished"];
}

const timeLabel = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

function getTaskSelectionReason(task, tasks) {
  const otherTasks = tasks.filter((item) => !item.completed && item.id !== task.id);
  if (!otherTasks.length) return "only open task";
  const samePriorityTasks = otherTasks.filter((item) => item.priorityStars === task.priorityStars);
  if (!samePriorityTasks.length) return "priority";
  if (samePriorityTasks.some((item) => item.deadlineOrder > task.deadlineOrder)) return "deadline";
  return "order (added first)";
}

function App({ user, onLogout }) {
  const [view, setView] = useState("work");
  const [tasks, setTasks] = useState(() => user?.id ? [] : starterTasks);
  const [activeId, setActiveId] = useState(1);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [expired, setExpired] = useState(false);
  const [adding, setAdding] = useState(false);
  const [savingTask, setSavingTask] = useState(false);
  const [tourDismissed, setTourDismissed] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftMinutes, setDraftMinutes] = useState("20");
  const [draftDeadline, setDraftDeadline] = useState("");
  const [draftBreakdown, setDraftBreakdown] = useState("");
  const [draftPreview, setDraftPreview] = useState(null);
  const [generatingSteps, setGeneratingSteps] = useState(false);
  const [draftSteps, setDraftSteps] = useState("");
  const [message, setMessage] = useState("");
  const [affirmation, setAffirmation] = useState("");
  const nextAffirmation = useRef(0);
  const [reminderToast, setReminderToast] = useState("");
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [dataLoading, setDataLoading] = useState(Boolean(user?.id));
  const [dataError, setDataError] = useState("");
  const [rewardLedger, setRewardLedger] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [dailyStartTimes, setDailyStartTimes] = useState([]);
  const [dailyTasks, setDailyTasks] = useState([]);
  const [draftDailyTasks, setDraftDailyTasks] = useState("");
  const [draftStartTime, setDraftStartTime] = useState("");
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [notificationPermission, setNotificationPermission] = useState(
    () => typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported",
  );
   const sentStartReminders = useRef(new Set());

  useEffect(() => {
    if (!user?.id) return undefined;
    let current = true;
    setDataLoading(true);
    Promise.all([
      apiRequest(`/tasks?timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC")}`),
      apiRequest("/rewards"),
      apiRequest("/notifications"),
      apiRequest("/preferences"),
      apiRequest("/daily-tasks"),
    ]).then(([taskData, rewardData, notificationData, preferences, dailyTaskData]) => {
      if (!current) return;
      const nextTasks = taskData.tasks.map(fromApiTask);
      setTasks(nextTasks);
      const nextActive = nextTasks.find((task) => !task.completed);
      setActiveId(nextActive?.id);
      if (nextActive) setRemaining(nextActive.duration * 60);
      setRewardLedger(rewardData.rewards);
      setNotifications(notificationData.notifications);
      setDailyStartTimes(preferences.dailyStartTimes);
      setDailyTasks(dailyTaskData.dailyTasks);
      if (preferences.timezone) setTimezone(preferences.timezone);
      setDataError("");
    }).catch((error) => {
      if (current) setDataError(error.message);
    }).finally(() => {
      if (current) setDataLoading(false);
    });
    return () => { current = false; };
  }, [user?.id]);

  const ordered = useMemo(
    () => [...tasks].sort((a, b) => Number(a.completed) - Number(b.completed) || b.priorityStars - a.priorityStars || a.deadlineOrder - b.deadlineOrder || String(a.id).localeCompare(String(b.id))),
    [tasks],
  );
  const recommendedTask = ordered.find((task) => !task.completed);

  useEffect(() => {
    if (!dailyStartTimes.length) return undefined;
    const checkStartTimes = () => {
      const now = new Date();
      const time = new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(now);
      const day = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(now);
      if (!dailyStartTimes.includes(time)) return;
      const reminderKey = `${day}-${time}`;
      if (sentStartReminders.current.has(reminderKey)) return;
      sentStartReminders.current.add(reminderKey);

      const selectionReason = recommendedTask
        ? getTaskSelectionReason(recommendedTask, tasks)
        : "your task list";
      const taskName = recommendedTask?.title ?? "Pick a task to start";
      const estimatedTime = recommendedTask ? `${recommendedTask.duration} min` : "Not set";
      const messageText = `Your planned work time is here. Start whenever you’re ready.\nTask: ${taskName}\nSet by: ${selectionReason}\nNeeded: ${estimatedTime}`;
      setMessage(messageText);
      setReminderToast({ message: messageText, taskId: recommendedTask?.id ?? null });
      if ("Notification" in window && Notification.permission === "granted") {
        const reminder = new Notification("Your planned work time is here", {
          body: messageText,
          icon: mascot,
        });
        reminder.onclick = () => {
          openReminder(recommendedTask?.id);
          window.focus();
        };
      }
      if (user?.id) {
        apiRequest("/notifications", {
          method: "POST",
          body: {
            type: "reminder",
            taskId: recommendedTask?.id ?? null,
            message: messageText,
            scheduledAt: now.toISOString(),
          },
        }).then(({ notification }) => setNotifications((items) => [...items, notification]))
          .catch((error) => setDataError(error.message));
      }
    };

    checkStartTimes();
    const interval = window.setInterval(checkStartTimes, 15_000);
    return () => window.clearInterval(interval);
  }, [dailyStartTimes, timezone, user?.id, recommendedTask?.id, tasks]);

  const activeTask = tasks.find((task) => task.id === activeId && !task.completed)
    ?? ordered.find((task) => !task.completed);
  const stepIndex = activeTask?.steps.findIndex((_, i) => !activeTask.done.includes(i)) ?? -1;
  const coins = user
    ? rewardLedger.filter((reward) => reward.type === "coin").reduce((sum, reward) => sum + reward.amount, 0)
    : tasks.reduce((sum, task) => sum + task.done.length, 0);
  const stars = user
    ? rewardLedger.filter((reward) => reward.type === "diamond").reduce((sum, reward) => sum + reward.amount, 0)
    : tasks.filter((task) => task.completed).length;

  // Nothing left to work on: stop the focus timer and put it back to its default.
  useEffect(() => {
    if (activeTask) return;
    setRunning(false);
    setExpired(false);
    setRemaining(25 * 60);
  }, [activeTask?.id]);

  useEffect(() => {
    if (!running || remaining <= 0) return undefined;
    // Measure real elapsed time: browsers slow down timers in background tabs.
    const startedAt = Date.now();
    const timer = window.setInterval(() => setRemaining(Math.max(0, remaining - Math.round((Date.now() - startedAt) / 1000))), 1000);
    return () => window.clearInterval(timer);
  }, [running, remaining]);

  useEffect(() => {
    if (running && remaining === 0 && !expired) {
      setRunning(false);
      setExpired(true);
      if (user?.id) {
        if (activeSessionId) {
          const expiredSessionId = activeSessionId;
          setActiveSessionId(null);
          apiRequest(`/focus-sessions/${expiredSessionId}`, { method: "PATCH", body: { status: "completed" } })
            .catch((error) => setDataError(error.message));
        }
        apiRequest("/notifications", {
          method: "POST",
          body: { type: "timer", message: "Your gentle timer ended. Take a breath and check in." },
        }).then(({ notification }) => setNotifications((items) => [...items, notification]))
          .catch((error) => setDataError(error.message));
      }
    }
  }, [running, remaining, expired, activeSessionId, user?.id]);

  async function closeActiveSession(status) {
    if (!user?.id || !activeSessionId) return;
    try {
      await apiRequest(`/focus-sessions/${activeSessionId}`, { method: "PATCH", body: { status } });
      setActiveSessionId(null);
    } catch (error) {
      setDataError(error.message);
    }
  }

  async function chooseTask(task) {
    if (task.completed) return;
    await closeActiveSession("abandoned");
    setActiveId(task.id);
    setRemaining(task.duration * 60);
    setRunning(false);
  }

  function openReminder(taskId) {
    setView("work");
    const task = tasks.find((item) => item.id === taskId && !item.completed);
    if (task) void chooseTask(task);
  }

  useEffect(() => {
    if (!affirmation) return undefined;
    const timeout = window.setTimeout(() => setAffirmation(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [affirmation]);

  // Words for actions taken in this window. The floating bar brings its own.
  function affirm() {
    setAffirmation(PINKU_MESSAGES[nextAffirmation.current % PINKU_MESSAGES.length]);
    nextAffirmation.current += 1;
  }

  async function finishStep(task, index, skipped = false, fromBar = false) {
    if (task.done.includes(index)) return;
    const origin = rewardOrigin();
    if (user?.id && task.stepIds?.[index]) {
      try {
        const result = await apiRequest(`/tasks/${task.id}/steps/${task.stepIds[index]}/complete`, {
          method: "POST",
          body: skipped ? { skipped: true } : {},
        });
        setTasks((list) => list.map((item) => item.id === task.id ? fromApiTask(result.task) : item));
        setRewardLedger((list) => [...list, result.reward]);
        if (!skipped) flyReward("coin", origin);
        if (!fromBar) affirm();
        setMessage(skipped ? "Step skipped. No guilt, just the next little thing." : "Tiny step done — you earned a coin!");
      } catch (error) {
        setDataError(error.message);
      }
      return;
    }
    setTasks((list) => list.map((item) => item.id === task.id ? { ...item, done: [...item.done, index] } : item));
    flyReward("coin", origin);
    if (!fromBar) affirm();
    setMessage("Tiny step done — you earned a coin!");
  }

  // Only the task being worked on affects the timer: move on to the next one.
  async function leaveFinishedTask(task) {
    if (activeTask?.id !== task.id) return;
    const next = ordered.find((item) => !item.completed && item.id !== task.id);
    setRunning(false);
    setExpired(false);
    setActiveId(next?.id);
    if (next) setRemaining(next.duration * 60);
    await closeActiveSession("completed");
  }

  async function finishTask(task, fromBar = false) {
    const origin = rewardOrigin();
    if (user?.id) {
      try {
        const result = await apiRequest(`/tasks/${task.id}/complete`, { method: "POST", body: {} });
        setTasks((list) => list.map((item) => item.id === task.id ? fromApiTask(result.task) : item));
        setRewardLedger((list) => [...list, ...result.rewards]);
        flyReward("diamond", origin);
        if (!fromBar) affirm();
        await leaveFinishedTask(task);
        setMessage("Full task finished — a diamond star for you!");
      } catch (error) {
        setDataError(error.message);
      }
      return;
    }
    setTasks((list) => list.map((item) => item.id === task.id
      ? { ...item, completed: true, done: item.steps.map((_, i) => i) }
      : item));
    flyReward("diamond", origin);
    if (!fromBar) affirm();
    await leaveFinishedTask(task);
    setMessage("Full task finished — a diamond star for you!");
  }

  async function addTask(event) {
    event.preventDefault();
    if (savingTask || generatingSteps) return;
    const title = draftTitle.trim();
    if (!title) return;
    const duration = Number(draftMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setDataError("Time needed must be a whole number from 1 to 1440 minutes.");
      return;
    }
    const date = draftDeadline ? new Date(draftDeadline) : null;
    const ownSteps = draftBreakdown === "manual" ? toStepTitles(draftSteps) : [];
    const automaticPreview = draftBreakdown === "automatic"
      && draftPreview?.title === title
      && draftPreview?.duration === duration
      ? draftPreview.steps
      : [];
    const taskSteps = draftBreakdown === "manual"
      ? ownSteps
      : draftBreakdown === "automatic"
        ? automaticPreview
        : [title];
    if (!taskSteps.length) {
      setDataError("Add at least one manual step or generate the automatic step preview before saving.");
      return;
    }
    let task;
    if (user?.id) {
      setSavingTask(true);
      try {
        const { task: savedTask } = await apiRequest("/tasks", {
          method: "POST",
          body: {
            title,
            duration,
            estimatedMinutes: duration,
            deadline: date?.toISOString() ?? null,
            priority: "Normal",
            priorityStars: 3,
            steps: taskSteps.map((step) => ({ title: step })),
            ...(draftBreakdown && { stepsSource: draftBreakdown === "automatic" ? "ai" : "manual" }),
          },
        });
        task = fromApiTask(savedTask);
        setDataError("");
      } catch (error) {
        setDataError(error.message);
        return;
      } finally {
        setSavingTask(false);
      }
    } else {
      const id = Math.max(...tasks.map((task) => task.id), 0) + 1;
      task = {
        id, title, duration,
        deadline: date ? date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "No deadline",
        deadlineOrder: date?.getTime() ?? Number.MAX_SAFE_INTEGER,
        priority: "Normal",
        priorityStars: 3,
        steps: taskSteps,
        ...(draftBreakdown && { stepsSource: draftBreakdown === "manual" ? "manual" : "ai" }),
        done: [],
        completed: false,
      };
    }
    setTasks((list) => [...list, task]);
    setActiveId(task.id);
    setRemaining(duration * 60);
    setDraftTitle("");
    setDraftMinutes("20");
    setDraftDeadline("");
    setDraftBreakdown("");
    setDraftPreview(null);
    setDraftSteps("");
    setAdding(false);
    setMessage("Saved for later. You did the remembering part!");
  }

  async function chooseAutomaticBreakdown() {
    const title = draftTitle.trim();
    if (!title || generatingSteps || savingTask) return;
    const duration = Number(draftMinutes);
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setDataError("Time needed must be a whole number from 1 to 1440 minutes.");
      return;
    }
    setDraftBreakdown("automatic");
    setDraftSteps("");
    setDraftPreview(null);
    setGeneratingSteps(true);
    setDataError("");
    try {
      const steps = user?.id
        ? (await apiRequest("/tasks/preview-steps", {
          method: "POST",
          body: { title, estimatedMinutes: duration },
        })).steps.map((step) => step.title)
        : getGuestFallbackSteps(title);
      setDraftPreview({ title, duration, steps });
    } catch (error) {
      setDataError(error.message);
    } finally {
      setGeneratingSteps(false);
    }
  }

  function chooseManualBreakdown() {
    if (generatingSteps || savingTask) return;
    setDraftBreakdown("manual");
    setDraftPreview(null);
    setDataError("");
  }

  async function updatePriority(taskId, priorityStars) {
    if (user?.id) {
      try {
        await apiRequest(`/tasks/${taskId}`, { method: "PATCH", body: { priorityStars } });
        setDataError("");
      } catch (error) {
        setDataError(error.message);
        return;
      }
    }
    setTasks((list) => list.map((task) => task.id === taskId ? { ...task, priorityStars } : task));
  }

  // Sends a step change to the API (signed in) or applies it locally (guest).
  async function changeSteps(task, path, options, applyLocally) {
    if (user?.id) {
      try {
        const { task: updatedTask } = await apiRequest(`/tasks/${task.id}${path}`, options);
        setTasks((list) => list.map((item) => item.id === task.id ? fromApiTask(updatedTask) : item));
        setDataError("");
      } catch (error) {
        setDataError(error.message);
        return false;
      }
    } else {
      setTasks((list) => list.map((item) => item.id === task.id ? applyLocally(item) : item));
    }
    return true;
  }

  function editStep(task, index, title) {
    return changeSteps(task, `/steps/${task.stepIds?.[index]}`, { method: "PATCH", body: { title } },
      (item) => ({ ...item, steps: item.steps.map((step, i) => i === index ? title : step) }));
  }

  function addStep(task, title) {
    return changeSteps(task, "/steps", { method: "POST", body: { title } },
      (item) => ({ ...item, steps: [...item.steps, title] }));
  }

  function deleteStep(task, index) {
    return changeSteps(task, `/steps/${task.stepIds?.[index]}`, { method: "DELETE" },
      (item) => ({
        ...item,
        steps: item.steps.filter((_, i) => i !== index),
        done: item.done.filter((i) => i !== index).map((i) => i > index ? i - 1 : i),
      }));
  }

  function replaceSteps(task, titles) {
    return changeSteps(task, "/steps", { method: "PUT", body: { steps: titles.map((title) => ({ title })) } },
      (item) => {
        const finished = item.steps.filter((_, i) => item.done.includes(i));
        return { ...item, steps: [...finished, ...titles], done: finished.map((_, i) => i), stepsSource: "manual" };
      });
  }

  async function deleteTask(task) {
   // if (!window.confirm(`Delete "${task.title}" and its steps? This can't be undone.`)) return;
    if (user?.id) {
      try {
        await apiRequest(`/tasks/${task.id}`, { method: "DELETE" });
        setDataError("");
      } catch (error) {
        setDataError(error.message);
        return;
      }
    }
    setTasks((list) => list.filter((item) => item.id !== task.id));
    if (reminderToast && reminderToast.taskId === task.id) setReminderToast("");
    if (activeTask?.id === task.id) {
      const next = ordered.find((item) => !item.completed && item.id !== task.id);
      setActiveId(next?.id);
      setRemaining(next ? next.duration * 60 : 25 * 60);
      setRunning(false);
      setExpired(false);
      setActiveSessionId(null);
    }
    setMessage("Task deleted.");
  }

  async function previewSteps(task) {
    const { steps } = await apiRequest("/tasks/preview-steps", {
      method: "POST",
      body: { title: task.title, estimatedMinutes: task.duration },
    });
    return steps.map((step) => step.title);
  }

  function skipStep(task, index, fromBar = false) {
    if (user?.id) {
      void finishStep(task, index, true, fromBar);
      return;
    }
    setTasks((list) => list.map((item) => item.id === task.id
      ? { ...item, done: [...new Set([...item.done, index])] }
      : item));
    if (!fromBar) affirm();
    setMessage("Step skipped. No guilt, just the next little thing.");
  }

  async function saveStartTimes(nextTimes) {
    if (user?.id) {
      try {
        const preferences = await apiRequest("/preferences", {
          method: "PATCH",
          body: { dailyStartTimes: nextTimes, timezone },
        });
        setDailyStartTimes(preferences.dailyStartTimes);
        setTimezone(preferences.timezone);
        setDataError("");
      } catch (error) {
        setDataError(error.message);
        return false;
      }
    } else {
      setDailyStartTimes(nextTimes);
    }
    return true;
  }

  async function addStartTime(event) {
    event.preventDefault();
    if (!draftStartTime || dailyStartTimes.includes(draftStartTime) || dailyStartTimes.length >= 8) return;
    const nextTimes = [...dailyStartTimes, draftStartTime].sort();
    if (await saveStartTimes(nextTimes)) setDraftStartTime("");
  }

  async function addDailyTask(event) {
    event.preventDefault();
    const titles = draftDailyTasks.split("\n").map((title) => title.trim()).filter(Boolean);
    if (!titles.length || !user?.id) return;
    try {
      const { dailyTasks: savedDailyTasks } = await apiRequest("/daily-tasks", { method: "POST", body: { titles } });
      setDailyTasks((list) => [...list, ...savedDailyTasks]);
      setDraftDailyTasks("");
      const taskData = await apiRequest(
        `/tasks?timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC")}`,
      );
      setTasks(taskData.tasks.map(fromApiTask));
      setDataError("");
      setMessage("Daily task saved. It will be on your task list each day.");
    } catch (error) {
      setDataError(error.message);
    }
  }

  async function deleteDailyTask(dailyTask) {
    try {
      await apiRequest(`/daily-tasks/${dailyTask._id}`, { method: "DELETE" });
      setDailyTasks((list) => list.filter((item) => item._id !== dailyTask._id));
      setDataError("");
      setMessage("Daily task removed. It won't be added again.");
    } catch (error) {
      setDataError(error.message);
    }
  }

  function requestNotificationPermission() {
    if (!("Notification" in window)) {
      setNotificationPermission("unsupported");
      return;
    }
    window.Notification.requestPermission().then(setNotificationPermission);
  }

  async function startTimer(extensionMinutes = 0) {
    if (user?.id && activeTask) {
      try {
        const { focusSession } = await apiRequest("/focus-sessions", {
          method: "POST",
          body: {
            taskId: activeTask.id,
            estimatedMinutes: Math.max(1, Math.ceil((remaining + extensionMinutes * 60) / 60)),
          },
        });
        setActiveSessionId(focusSession._id);
        setDataError("");
      } catch (error) {
        setDataError(error.message);
        return;
      }
    }
    if (extensionMinutes) {
      setRemaining((value) => value + extensionMinutes * 60);
      setExpired(false);
    }
    setRunning(true);
  }

  function pauseTimer() {
    if (user?.id) void closeActiveSession("completed");
    setRunning(false);
  }

  // "Skip task" moves to the next open task without completing this one.
  const openTasks = ordered.filter((task) => !task.completed);
  const longGoalRequest = (path, method, body) => apiRequest(`/long-goals${path}`, { method, body });

  async function reloadPlan() {
    const [taskData, rewardData] = await Promise.all([
      apiRequest(`/tasks?timezone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC")}`),
      apiRequest("/rewards"),
    ]);
    setTasks(taskData.tasks.map(fromApiTask));
    setRewardLedger(rewardData.rewards);
  }

  function skipTask() {
    const index = openTasks.findIndex((task) => task.id === activeTask.id);
    void chooseTask(openTasks[(index + 1) % openTasks.length]);
  }

  // Shows the body-doubling screen, bringing the app forward if it is behind other windows.
  function openBuddy() {
    setView("work");
    window.scrollTo?.({ top: 0 });
    // Electron: the main process catches this name and restores the window (electron.cjs).
    if (navigator.userAgent.includes("Electron")) window.open("", "pinku-main");
    else window.focus();
  }

  async function completeFeatureTour() {
    await apiRequest("/auth/feature-tour/complete", { method: "POST" });
    setTourDismissed(true);
  }

  return (
    <main className="app">
      <nav className="rail" aria-label="Pinku sections">
        <div className="rail-brand" aria-label="Pinku"><Heart size={22} fill="currentColor" /></div>
        <div className="rail-actions">
          <button data-tour="nav-work" className={`rail-button ${view === "work" ? "selected" : ""}`} aria-label="Work with Pinku" title="Work with Pinku" aria-current={view === "work" ? "page" : undefined} onClick={() => setView("work")}><Heart size={22} /></button>
          <div className="rail-task-anchor">
            <button data-tour="nav-tasks" className={`rail-button ${view === "tasks" ? "selected" : ""}`} aria-label="Task list" title="Task list" aria-current={view === "tasks" ? "page" : undefined} onClick={() => setView("tasks")}><ListTodo size={22} /></button>
          </div>
          <button data-tour="nav-daily" className={`rail-button ${view === "daily" ? "selected" : ""}`} aria-label="Daily tasks" title="Daily tasks" aria-current={view === "daily" ? "page" : undefined} onClick={() => setView("daily")}><Clock3 size={22} /></button>
          <button data-tour="nav-goals" className={`rail-button ${view === "goals" ? "selected" : ""}`} aria-label="Long-term targets" title="Long-term targets" aria-current={view === "goals" ? "page" : undefined} onClick={() => setView("goals")}><CalendarDays size={22} /></button>
          <button data-reward-target className={`rail-button ${view === "stats" ? "selected" : ""}`} aria-label="Stats" title="Stats" aria-current={view === "stats" ? "page" : undefined} onClick={() => setView("stats")}><BarChart3 size={22} /></button>
        </div>
        <div className="rail-bottom"><span className="rail-gem"><Gem size={18} /></span></div>
      </nav>

      {!dataLoading && <PinkuBar
        task={activeTask}
        stepIndex={stepIndex}
        time={timeLabel(remaining)}
        running={running}
        expired={expired}
        canSkipTask={openTasks.length > 1}
        onStepDone={() => finishStep(activeTask, stepIndex, false, true)}
        onSkipStep={() => skipStep(activeTask, stepIndex, true)}
        onTaskDone={() => finishTask(activeTask, true)}
        onCheer={setAffirmation}
        onSkipTask={skipTask}
        onToggleTimer={() => running ? pauseTimer() : startTimer()}
        onExtend={() => startTimer(10)}
        onOpenBuddy={openBuddy}
      />}

      {!dataLoading && user?.id && user.featureTourCompleted === false && !tourDismissed && (
        <FeatureTour onComplete={completeFeatureTour} onNavigate={setView} />
      )}

      <div className="app-content">
        <header className="topbar">
          <div className="wordmark"><span>Pinku</span><i>.</i><small>your gentle body-doubling space</small></div>
          <div className="topbar-actions">
            {user && <span className="user-greeting">Hi, {user.displayName}</span>}
            {user && <span className="notification-badge">{notifications.filter((notification) => !notification.readAt).length} reminders</span>}
            {activeTask && <div className="header-timer" data-tour="header-timer"><span className={`timer-indicator ${running ? "active" : ""}`} /><span>FOCUS TIMER</span><strong>{timeLabel(remaining)}</strong></div>}
            <button type="button" className="logout-button buddy-button" aria-current={view === "work" ? "page" : undefined} onClick={openBuddy}><Heart size={13} /> Body doubling</button>
            {onLogout && <button className="logout-button" onClick={onLogout}>Sign out</button>}
          </div>
        </header>

        {dataError && <p className="api-error" role="alert">{dataError}</p>}
        {dataLoading && <p className="loading-message" role="status">Loading your Pinku space…</p>}
        {reminderToast && <aside className="reminder-toast" role="status">
          <Bell size={17} />
          <span><strong>Pinku reminder</strong>{reminderToast.message}</span>
          <button className="reminder-open" onClick={() => { openReminder(reminderToast.taskId); setReminderToast(null); }}>Start with Pinku</button>
          <button aria-label="Dismiss reminder" onClick={() => setReminderToast("")}><X size={16} /></button>
        </aside>}
        {!dataLoading && view === "work" && (
          <section className="work-screen" data-tour="work-screen" aria-label="Work with Pinku">
            <header className="screen-heading">
              <span className="overline"><Sparkles size={14} /> YOUR BODY-DOUBLING BUDDY</span>
              <h1>{activeTask ? "We can start really, really small." : "Ready when you are."}</h1>
              <p>{activeTask ? "No rush. I’m right here with you." : "Add a tiny task and Pinku will help you get started."}</p>
            </header>
            <div className="mascot-stage">
              <div className="stage-glow" />
              <div className="stage-orbit" />
              <span className="stage-star star-left">✦</span><span className="stage-star star-right">✧</span>
              <PinkuFace className="hero-mascot" label="Pinku, your body-doubling buddy" />
              <span className="presence-pill"><i /> HERE WITH YOU</span>
            </div>
            {!activeTask ? (
              <div className="work-controls">
                <button className="primary-button" onClick={() => { setView("tasks"); setAdding(true); }}><Plus size={17} /> Add a task</button>
              </div>
            ) : <>
            <section className="current-step">
              <div className="step-copy">
                <label className="current-task-picker" htmlFor="current-task">
                  <span>WORKING ON</span>
                  <select id="current-task" aria-label="Choose a task to work on" value={activeTask.id} onChange={(event) => {
                    const task = tasks.find((item) => String(item.id) === event.target.value);
                    if (task) chooseTask(task);
                  }}>
                    {ordered.filter((task) => !task.completed).map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
                  </select>
                </label>
                <span className="overline">YOUR CURRENT TINY STEP</span>
                <h2>{stepIndex >= 0 ? activeTask.steps[stepIndex] : activeTask.steps.length ? "You finished every tiny step!" : "No tiny steps yet."}</h2>
                <p>{stepIndex < 0 ? "You can mark the task done, or take a little break." : "That’s enough to begin. One small thing at a time."}</p>
                <div className="step-progress"><span><i style={{ width: `${activeTask.steps.length ? activeTask.done.length / activeTask.steps.length * 100 : 100}%` }} /></span><small>{activeTask.done.length} of {activeTask.steps.length} tiny steps</small></div>
              </div>
              <div className="step-action">
                {stepIndex < 0
                  ? <button className="primary-button" onClick={() => finishTask(activeTask)}><Gem size={17} /> Finish task</button>
                  : <button className="primary-button" onClick={() => finishStep(activeTask, stepIndex)}><Check size={18} /> Done, next</button>}
                {stepIndex >= 0 && <button type="button" className="finish-early" onClick={() => finishTask(activeTask)}><Gem size={15} /> Mark task done</button>}
                <small><Coins size={13} /> {stepIndex < 0 ? "Diamond star on task finish" : "You’ll earn a coin"}</small>
              </div>
            </section>
            <LongGoalBreakdown key={activeTask.id} task={activeTask} onPreview={previewSteps} onSave={replaceSteps} />
            <div className="work-controls">
              <button className="primary-button timer-button" onClick={() => running ? pauseTimer() : startTimer()}>
                {running ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
                {running ? "Pause timer" : "Start my gentle timer"}
              </button>
              <span>A timer is a soft nudge, not a test.</span>
            </div>
            </>}
            {expired && (
              <div className="modal-backdrop" role="presentation">
                <section className="extension-dialog" role="dialog" aria-modal="true" aria-labelledby="extension-title">
                  <button className="dialog-close" aria-label="Close" onClick={() => { setExpired(false); setRemaining(0); }}><X size={17} /></button>
                  <span className="dialog-heart">♡</span>
                  <h2 id="extension-title">Don’t worry, it happens.</h2>
                  <p>Add 10 more minutes to this task?</p>
                  <button className="primary-button" onClick={() => startTimer(10)}>Yes, give me 10 more</button>
                </section>
              </div>
            )}
          </section>
        )}

        {user?.id && <LongGoals visible={view === "goals"} ready={!dataLoading} finishedKey={tasks.filter((task) => task.completed).length} call={longGoalRequest} onPlanChange={reloadPlan} />}
        {view === "daily" && (
          <section className="content-view daily-tasks-view" aria-label="Daily tasks">
            <div className="view-heading">
              <div><span className="overline"><Clock3 size={14} /> YOUR DAILY ROUTINE</span><h1>Daily tasks</h1><p>Add daily tasks at once so you won’t have to add them every day.</p></div>
            </div>
            {!user?.id
              ? <p className="daily-tasks-note">Sign in to save daily tasks to your account.</p>
              : <>
                <form className="daily-task-form" onSubmit={addDailyTask}>
                  <label htmlFor="daily-task-titles">What should be on your list every day? Add one task per line.</label>
                  <div><textarea id="daily-task-titles" maxLength={12000} placeholder={"3 meals\nBrushing\nShower"} rows={4} value={draftDailyTasks} onChange={(event) => setDraftDailyTasks(event.target.value)} />
                    <button className="primary-button" type="submit" disabled={!draftDailyTasks.trim()}><Plus size={16} /> Add daily tasks</button></div>
                </form>
                {dailyTasks.length
                  ? <div className="daily-task-list" aria-label="Saved daily tasks">{dailyTasks.map((dailyTask) => <article className="daily-task-row" key={dailyTask._id}>
                    <span>{dailyTask.title}</span>
                    <button type="button" aria-label={`Remove daily task ${dailyTask.title}`} onClick={() => deleteDailyTask(dailyTask)}><X size={16} /> Remove</button>
                  </article>)}</div>
                  : <p className="daily-tasks-note">No daily tasks saved yet. Add one and it will appear in your task list each day.</p>}
                <p className="daily-tasks-note">Removing a daily task stops future repeats. Delete its task-list entry to remove it for today only.</p>
              </>}
          </section>
        )}
        {view === "tasks" && (
          <section className="content-view" aria-label="Task list">
            <div className="view-heading">
              <div><span className="overline">YOUR LITTLE PLAN</span><h1>Tasks, at your pace</h1><p>Deadlines help sort things, but you’re in charge.</p></div>
              <button className="primary-button" onClick={() => setAdding((value) => !value)}><Plus size={17} /> Add a task</button>
            </div>
            <section className="start-times-card" aria-label="Daily start times">
              <div className="start-times-heading">
                <div><span className="overline">YOUR DAILY RHYTHM</span><h2>When should Pinku remind you?</h2><p>Pick a daily start time, establish your work routine in a rythm</p></div>
                {notificationPermission !== "granted" && <button className="notification-permission" type="button" disabled={notificationPermission === "denied" || notificationPermission === "unsupported"} onClick={requestNotificationPermission}>
                  {notificationPermission === "unsupported" ? "Notifications unavailable" : notificationPermission === "denied" ? "Notifications blocked" : "Enable notifications"}
                </button>}
              </div>
              <form className="start-time-form" onSubmit={addStartTime}>
                                <span className="time-label">Add a daily start time</span>
                <TimeSelect label="Daily start time" value={draftStartTime} onChange={setDraftStartTime} />
                <button className="primary-button" type="submit" disabled={!draftStartTime || dailyStartTimes.includes(draftStartTime) || dailyStartTimes.length >= 8}><Plus size={15} /> Add time</button>
              </form>
              {dailyStartTimes.length > 0
                ? <div className="start-time-list" aria-label="Scheduled daily reminders">{dailyStartTimes.map((time) => <div className="start-time-chip" key={time}>
                  <Clock3 size={14} /><strong>{new Date(`2000-01-01T${time}:00`).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</strong><span>daily</span>
                  <button type="button" aria-label={`Remove ${time} reminder`} onClick={() => saveStartTimes(dailyStartTimes.filter((item) => item !== time))}><X size={14} /></button>
                </div>)}</div>
                : <p className="no-start-times">No reminder times yet. Add one or more times that work for you.</p>}
              <p className="start-times-footnote"><Heart size={13} /> Times use {timezone}. Notifications arrive only while Pinku is open; timer stays off until you start it.</p>
              {!user?.id && <p className="start-times-footnote">Sign in to keep these reminder times with your account.</p>}
            </section>
            {adding && <form className="add-form" aria-busy={savingTask || generatingSteps} onSubmit={addTask}>
                           <label>What’s on your mind?<input autoFocus required maxLength={240} disabled={savingTask || generatingSteps} placeholder="Any task you want to remember…" value={draftTitle} onChange={(event) => { setDraftTitle(event.target.value); setDraftPreview(null); }} /></label>
                           <label>Time needed (minutes)<input aria-label="Time needed in minutes" disabled={savingTask || generatingSteps} type="number" min="1" max="1440" value={draftMinutes} onChange={(event) => { setDraftMinutes(event.target.value); setDraftPreview(null); }} /></label>
                           <div className="deadline-field">
                <label>Real deadline (optional)<input aria-label="Real deadline" disabled={savingTask} type="date" value={draftDeadline.slice(0, 10)} onChange={(event) => setDraftDeadline(event.target.value ? `${event.target.value}T${draftDeadline.slice(11) || "23:59"}` : "")} /></label>
                <TimeSelect label="Deadline time" disabled={savingTask || !draftDeadline} value={draftDeadline.slice(11)} onChange={(time) => setDraftDeadline(`${draftDeadline.slice(0, 10)}T${time}`)} />
              </div>
                           <button className="primary-button" type="submit" disabled={savingTask || generatingSteps || (draftBreakdown === "manual" && !toStepTitles(draftSteps).length) || (draftBreakdown === "automatic" && (!draftPreview?.steps?.length || draftPreview.title !== draftTitle.trim() || draftPreview.duration !== Number(draftMinutes)))}><Plus size={16} /> {savingTask ? "Saving task…" : "Save task"}</button>
              <div className="manual-offer">
                <span>How should Pinku break this task down?</span>
                <div className="breakdown-options">
                               <button type="button" className={draftBreakdown === "automatic" ? "selected" : ""} aria-pressed={draftBreakdown === "automatic"} disabled={savingTask || generatingSteps || !draftTitle.trim()} onClick={chooseAutomaticBreakdown}>Break the steps automatically</button>
                               <button type="button" className={draftBreakdown === "manual" ? "selected" : ""} aria-pressed={draftBreakdown === "manual"} disabled={savingTask || generatingSteps} onClick={chooseManualBreakdown}>Break the steps manually</button>
                </div>
                             {draftBreakdown === "automatic" && <div className="step-preview" aria-live="polite">
                               {generatingSteps
                                 ? <p role="status"><LoaderCircle size={18} className="loading-spinner" /> Pinku is breaking this task into steps…</p>
                                 : draftPreview?.steps?.length
                                   ? <ol aria-label="Preview of automatic task steps">{draftPreview.steps.map((step, index) => <li key={`${index}-${step}`}>{step}</li>)}</ol>
                                   : <p>Choose automatic steps to generate a preview before saving.</p>}
                               {draftPreview?.steps?.length > 0 && !generatingSteps && <button type="button" disabled={savingTask} onClick={chooseAutomaticBreakdown}>Regenerate steps</button>}
                             </div>}
                             {draftBreakdown === "manual" && <textarea aria-label="Your own steps, one per line" required placeholder="One tiny step per line" rows={4} value={draftSteps} disabled={savingTask} onChange={(event) => setDraftSteps(event.target.value)} />}
              </div>
                           {savingTask && <p className="task-save-status" role="status"><LoaderCircle size={20} className="loading-spinner" /> Saving your task…</p>}
              <p><Heart size={13} /> Your timer is a gentle artificial deadline. No real deadline needed.</p>
            </form>}
            <div className="task-list">
              {ordered.length === 0 && <p className="empty-tasks">Nothing on your list yet. Add one small thing whenever you’re ready.</p>}
              {ordered.map((task) => <article className={`task-row ${task.completed ? "task-finished" : ""}`} key={task.id}>
                <button className={`task-check ${task.completed ? "checked" : ""}`} aria-label={task.completed ? `${task.title} completed` : `Mark ${task.title} done`} disabled={task.completed} onClick={() => finishTask(task)}>{task.completed && <Check size={15} />}</button>
                <div className="task-details">
                  <button className="task-name" onClick={() => { chooseTask(task); setView("work"); }}>{task.title}</button>
                  <div className="task-metadata"><span><Clock3 size={13} /> {task.duration} min</span><span>{task.deadline}</span><span>{task.done.length}/{task.steps.length} steps</span></div>
                  <TaskSteps
                    task={task}
                    onComplete={(index) => finishStep(task, index)}
                    onSkip={(index) => skipStep(task, index)}
                    onEdit={(index, title) => editStep(task, index, title)}
                    onDelete={(index) => deleteStep(task, index)}
                    onAdd={(title) => addStep(task, title)}
                    onReplace={(titles) => replaceSteps(task, titles)}
                    onPreview={previewSteps}
                     onDeleteTask={() => deleteTask(task)}
                  />
                </div>
                <div className="task-side">
                  <span className="deadline-chip">{task.deadline}</span>
                  <div className="priority-rating" role="radiogroup" aria-label={`Priority for ${task.title}`}>
                    <span>Priority</span>
                    {[1, 2, 3, 4, 5].map((value) => <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-label={`Set ${task.title} priority to ${value} ${value === 1 ? "star" : "stars"}`}
                      aria-checked={task.priorityStars === value}
                      className={value <= task.priorityStars ? "selected" : ""}
                      disabled={task.completed}
                      onClick={() => updatePriority(task.id, value)}
                    ><Star size={15} fill={value <= task.priorityStars ? "currentColor" : "none"} /></button>)}
                  </div>
                  {!task.completed && <button className="choose-task" onClick={() => { chooseTask(task); setView("work"); }}>Work with Pinku <span>→</span></button>}
                  {task.completed && <span className="earned-star"><Gem size={14} /> Diamond star earned</span>}
                 
                </div>
              </article>)}
            </div>
          </section>
        )}

        {!dataLoading && view === "stats" && (
          <section className="content-view stats-view" aria-label="Stats">
            <div className="view-heading"><div><span className="overline">YOUR LITTLE WINS</span><h1>Look at you go!</h1><p>Every step counts, even the tiny ones.</p></div><Sparkles className="stats-sparkle" size={28} /></div>
            <div className="stats-grid">
              <article className="stat-card" data-tour="coin-card"><span className="stat-icon coin-icon"><img src={IMAGES.coin} alt="" width={32} height={32} /></span><strong>{coins}</strong><h2>Tiny-step coins</h2><p>One for every little step you completed or skipped.</p></article>
              <article className="stat-card" data-tour="diamond-card"><span className="stat-icon gem-icon"><img src={IMAGES.diamond} alt="" width={32} height={32} style={{ objectFit: "contain" }} /></span><strong>{stars}</strong><h2>Diamond stars</h2><p>One for each task you finished. Look at that!</p></article>
              <article className="stat-card streak-card"><span className="stat-icon heart-icon"><Heart size={22} /></span><strong>2 days</strong><h2>Gentle streak</h2><p>You showed up for yourself. That matters.</p><div className="streak-dots"><i /><i /><i /><i /><i /><i /><i /></div></article>
            </div>
            <section className="stats-note"><img src={mascot} alt="" /><p><strong>Being consistent itself is progress</strong><br />Coming back is part of the practice.</p></section>
          </section>
        )}
        {affirmation && <p className="main-affirmation" aria-live="polite">{affirmation}</p>}
        <div className="sr-only" role="status" aria-live="polite">{message}</div>
      </div>
    </main>
  );
}

export default App;