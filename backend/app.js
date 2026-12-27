import argon2 from "argon2";
import MongoStore from "connect-mongo";
import express from "express";
import { rateLimit } from "express-rate-limit";
import session from "express-session";
import helmet from "helmet";
import mongoose from "mongoose";
import FocusSession from "./models/FocusSession.js";
import DailyTask from "./models/DailyTask.js";
import Notification from "./models/Notification.js";
import Reward from "./models/Reward.js";
import Task from "./models/Task.js";
import User from "./models/User.js";
import { registerLongGoals } from "./long-goals.js";
import { createStepGenerator, normalizeSteps, StepGenerationError } from "./services/step-generator.js";

const asyncRoute = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const publicUser = (user) => ({
  id: user._id.toString(),
  email: user.email,
  displayName: user.displayName,
  coinBalance: user.coinBalance,
  diamondBalance: user.diamondBalance,
  featureTourCompleted: user.featureTourCompleted ?? false,
  dailyStartTimes: user.dailyStartTimes ?? [],
  timezone: user.timezone ?? null,
});

const legacyPriorityForStars = (stars) => stars >= 4 ? "High" : stars <= 2 ? "Low" : "Normal";

const userModels = { User, Task, DailyTask, FocusSession, Notification, Reward };

function localDateInTimezone(timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function dateInTimezone(date, timezone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function createApp({
  sessionSecret = process.env.SESSION_SECRET,
  appOrigin = process.env.APP_ORIGIN ?? "http://localhost:5173",
  sessionStore,
  getDatabaseState = () => mongoose.connection.readyState,
  models = userModels,
  stepGenerator = createStepGenerator(),
} = {}) {
  if (!sessionSecret || sessionSecret.length < 32) {
    throw new Error("SESSION_SECRET must be set to at least 32 characters.");
  }

  const expectedOrigin = new URL(appOrigin).origin;
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "style-src": ["'self'", "https://fonts.googleapis.com"],
        "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
      },
    },
  }));
  app.use(express.json({ limit: "256kb" }));
  app.use("/api", (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    if (req.get("origin") !== expectedOrigin) {
      return res.status(403).json({ error: "Request origin is not allowed." });
    }
    return next();
  });
  app.use(session({
    name: "pinku.sid",
    secret: sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }));

  app.get("/api/health", (_req, res) => {
    const databaseReady = getDatabaseState() === 1;
    res.status(databaseReady ? 200 : 503).json({
      status: databaseReady ? "ready" : "not_ready",
      database: databaseReady ? "connected" : "disconnected",
    });
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Please try again later." },
  });

  const requireAuth = (req, res, next) => {
    if (!req.session.userId) return res.status(401).json({ error: "Please sign in." });
    return next();
  };

  const regenerateSession = (req) => new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve());
  });
  const saveSession = (req) => new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve());
  });

  app.post("/api/auth/signup", authLimiter, asyncRoute(async (req, res) => {
    const displayName = typeof req.body?.displayName === "string" ? req.body.displayName.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body?.password;
    if (
      !displayName || displayName.length > 80 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof password !== "string" || password.length < 8 || password.length > 128
    ) {
      return res.status(400).json({ error: "Enter a name, valid email, and password of 8–128 characters." });
    }

    try {
      const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
      const user = await models.User.create({ displayName, email, passwordHash });
      await regenerateSession(req);
      req.session.userId = user._id.toString();
      await saveSession(req);
      return res.status(201).json({ user: publicUser(user) });
    } catch (error) {
      if (error?.code === 11000) return res.status(409).json({ error: "An account already exists for that email." });
      throw error;
    }
  }));

  app.post("/api/auth/login", authLimiter, asyncRoute(async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body?.password;
    if (!email || typeof password !== "string" || password.length > 128) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    const user = await models.User.findOne({ email }).select("+passwordHash");
    if (!user || !(await argon2.verify(user.passwordHash, password))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }
    await regenerateSession(req);
    req.session.userId = user._id.toString();
    await saveSession(req);
    return res.json({ user: publicUser(user) });
  }));

  app.get("/api/auth/me", requireAuth, asyncRoute(async (req, res) => {
    const user = await models.User.findById(req.session.userId);
    if (!user) {
      return req.session.destroy((error) => {
        if (error) return res.status(500).json({ error: "Unable to clear invalid session." });
        return res.status(401).json({ error: "Please sign in." });
      });
    }
    return res.json({ user: publicUser(user) });
  }));

  app.post("/api/auth/feature-tour/complete", requireAuth, asyncRoute(async (req, res) => {
    const user = await models.User.findByIdAndUpdate(
      req.session.userId,
      { $set: { featureTourCompleted: true } },
      { new: true, runValidators: true },
    );
    if (!user) return res.status(404).json({ error: "User not found." });
    return res.json({ user: publicUser(user) });
  }));

  app.get("/api/preferences", requireAuth, asyncRoute(async (req, res) => {
    const user = await models.User.findById(req.session.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    return res.json({
      dailyStartTimes: user.dailyStartTimes ?? [],
      timezone: user.timezone ?? null,
    });
  }));

  app.patch("/api/preferences", requireAuth, asyncRoute(async (req, res) => {
    const { dailyStartTimes, timezone } = req.body ?? {};
    if (
      !Array.isArray(dailyStartTimes) ||
      dailyStartTimes.length > 8 ||
      dailyStartTimes.some((time) => typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
      new Set(dailyStartTimes).size !== dailyStartTimes.length
    ) {
      return res.status(400).json({ error: "Provide up to 8 unique daily start times in HH:mm format." });
    }
    if (typeof timezone !== "string" || timezone.length > 100) {
      return res.status(400).json({ error: "Provide a valid timezone." });
    }
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    } catch {
      return res.status(400).json({ error: "Provide a valid timezone." });
    }
    const user = await models.User.findByIdAndUpdate(
      req.session.userId,
      { $set: { dailyStartTimes, timezone } },
      { new: true, runValidators: true },
    );
    if (!user) return res.status(404).json({ error: "User not found." });
    return res.json({
      dailyStartTimes: user.dailyStartTimes,
      timezone: user.timezone,
    });
  }));

  app.post("/api/auth/logout", asyncRoute(async (req, res) => {
    if (!req.session) return res.sendStatus(204);
    req.session.destroy((error) => {
      if (error) return res.status(500).json({ error: "Unable to sign out." });
      res.clearCookie("pinku.sid", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
      return res.sendStatus(204);
    });
  }));

  app.get("/api/tasks", requireAuth, asyncRoute(async (req, res) => {
    const user = await models.User.findById(req.session.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    const requestedTimezone = typeof req.query.timezone === "string" ? req.query.timezone : null;
    const timezone = user.timezone || requestedTimezone || "UTC";
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    } catch {
      return res.status(400).json({ error: "Provide a valid timezone." });
    }
    const occurrenceDate = localDateInTimezone(timezone);
    const dailyTasks = await models.DailyTask.find({ userId: req.session.userId });
    for (const dailyTask of dailyTasks) {
      const existing = await models.Task.findOne({
        userId: req.session.userId,
        dailyTaskId: dailyTask._id,
        occurrenceDate,
      });
      if (existing) continue;
      try {
        await models.Task.create({
          userId: req.session.userId,
          dailyTaskId: dailyTask._id,
          occurrenceDate,
          title: dailyTask.title,
          estimatedMinutes: 20,
          steps: [],
        });
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }
    const tasks = await models.Task.find({
      userId: req.session.userId,
      deletedAt: null,
      $or: [{ dailyTaskId: null }, { occurrenceDate }],
    });
    return res.json({ tasks });
  }));

  app.get("/api/stats/weekly-tasks", requireAuth, asyncRoute(async (req, res) => {
    const user = await models.User.findById(req.session.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    const requestedTimezone = typeof req.query.timezone === "string" ? req.query.timezone : null;
    const timezone = user.timezone || requestedTimezone || "UTC";
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    } catch {
      return res.status(400).json({ error: "Provide a valid timezone." });
    }
    const today = localDateInTimezone(timezone);
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(`${today}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() - (6 - index));
      return date.toISOString().slice(0, 10);
    });
    const tasks = await models.Task.find({ userId: req.session.userId });
    const counts = Object.fromEntries(days.map((day) => [day, 0]));
    for (const task of tasks) {
      if (task.completed && task.completedAt) {
        const day = dateInTimezone(new Date(task.completedAt), timezone);
        if (Object.hasOwn(counts, day)) counts[day] += 1;
      }
    }
    return res.json({ days: days.map((day) => ({ day, count: counts[day] })) });
  }));

  app.get("/api/daily-tasks", requireAuth, asyncRoute(async (req, res) => {
    const dailyTasks = await models.DailyTask.find({ userId: req.session.userId });
    return res.json({ dailyTasks });
  }));

  app.post("/api/daily-tasks", requireAuth, asyncRoute(async (req, res) => {
    const titles = Array.isArray(req.body?.titles)
      ? req.body.titles.map((title) => typeof title === "string" ? title.trim() : "")
      : [];
    if (
      !titles.length || titles.length > 50 ||
      titles.some((title) => !title || title.length > 240) ||
      new Set(titles).size !== titles.length
    ) {
      return res.status(400).json({ error: "Enter 1–50 unique daily task titles, each 1–240 characters." });
    }
    const dailyTasks = await models.DailyTask.insertMany(
      titles.map((title) => ({ userId: req.session.userId, title })),
    );
    return res.status(201).json({ dailyTasks });
  }));

  app.delete("/api/daily-tasks/:dailyTaskId", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.dailyTaskId)) return res.status(400).json({ error: "Invalid daily task ID." });
    const dailyTask = await models.DailyTask.findOneAndDelete({
      _id: req.params.dailyTaskId,
      userId: req.session.userId,
    });
    if (!dailyTask) return res.status(404).json({ error: "Daily task not found." });
    return res.sendStatus(204);
  }));

  app.post("/api/tasks/preview-steps", requireAuth, asyncRoute(async (req, res) => {
    const { title, estimatedMinutes } = req.body ?? {};
    if (typeof title !== "string" || !title.trim() || title.trim().length > 240) {
      return res.status(400).json({ error: "Enter a task title of at most 240 characters." });
    }
    if (!Number.isInteger(estimatedMinutes) || estimatedMinutes < 1 || estimatedMinutes > 1440) {
      return res.status(400).json({ error: "Time needed must be a whole number from 1 to 1440 minutes." });
    }
    const steps = normalizeSteps(await stepGenerator({ title: title.trim(), estimatedMinutes }));
    if (!steps) throw new StepGenerationError("AI returned invalid task steps. Please try again.", 502);
    return res.json({ steps });
  }));

  app.post("/api/tasks", requireAuth, asyncRoute(async (req, res) => {
    const { title, priority, priorityStars, deadline, estimatedMinutes, steps, stepsSource } = req.body ?? {};
    if (priorityStars !== undefined && (!Number.isInteger(priorityStars) || priorityStars < 1 || priorityStars > 5)) {
      return res.status(400).json({ error: "Priority stars must be a whole number from 1 to 5." });
    }
    let savedSteps;
    if (Array.isArray(steps) && steps.length > 0) {
      savedSteps = normalizeSteps(steps, { min: 1 });
      if (!savedSteps) return res.status(400).json({ error: "Each tiny step needs 1–240 characters." });
    } else {
      savedSteps = normalizeSteps(await stepGenerator({ title, estimatedMinutes }));
      if (!savedSteps) {
        throw new StepGenerationError("AI returned invalid task steps. Please try again.", 502);
      }
    }
    const task = await models.Task.create({
      userId: req.session.userId,
      title,
      priority: Number.isInteger(priorityStars) ? legacyPriorityForStars(priorityStars) : priority,
      priorityStars,
      deadline: deadline || null,
      estimatedMinutes,
      steps: savedSteps,
      stepsSource: Array.isArray(steps) && steps.length > 0
        ? (stepsSource === "ai" ? "ai" : "manual")
        : "ai",
    });
    return res.status(201).json({ task });
  }));

  app.patch("/api/tasks/:taskId", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ error: "Invalid task ID." });
    if (Object.hasOwn(req.body ?? {}, "priorityStars")
      && (!Number.isInteger(req.body.priorityStars) || req.body.priorityStars < 1 || req.body.priorityStars > 5)) {
      return res.status(400).json({ error: "Priority stars must be a whole number from 1 to 5." });
    }
    const updates = {};
    for (const key of ["title", "priority", "priorityStars", "deadline", "estimatedMinutes"]) {
      if (Object.hasOwn(req.body ?? {}, key)) updates[key] = key === "title" && typeof req.body[key] === "string"
        ? req.body[key].trim()
        : req.body[key];
    }
    if (Number.isInteger(updates.priorityStars)) updates.priority = legacyPriorityForStars(updates.priorityStars);
    if (!Object.keys(updates).length) return res.status(400).json({ error: "No editable task fields provided." });
    const task = await models.Task.findOneAndUpdate(
      { _id: req.params.taskId, userId: req.session.userId },
      { $set: updates },
      { new: true, runValidators: true },
    );
    if (!task) return res.status(404).json({ error: "Task not found." });
    return res.json({ task });
  }));

  app.delete("/api/tasks/:taskId", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ error: "Invalid task ID." });
    const owned = { userId: req.session.userId };
    const dailyTask = await models.Task.findOne({ _id: req.params.taskId, ...owned, dailyTaskId: { $ne: null } });
    if (dailyTask) {
      const updated = await models.Task.findOneAndUpdate(
        { _id: req.params.taskId, ...owned },
        { $set: { deletedAt: new Date() } },
        { new: true },
      );
      if (!updated) return res.status(404).json({ error: "Task not found." });
      return res.sendStatus(204);
    }
    const task = await models.Task.findOneAndDelete({ _id: req.params.taskId, ...owned });
    if (!task) return res.status(404).json({ error: "Task not found." });
    // Earned rewards are kept; only records that point at the deleted task are removed.
    await models.FocusSession.deleteMany({ taskId: req.params.taskId, ...owned });
    await models.Notification.deleteMany({ taskId: req.params.taskId, ...owned });
    return res.sendStatus(204);
  }));

  // Add one step to the end of the list.
  app.post("/api/tasks/:taskId/steps", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ error: "Invalid task ID." });
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title || title.length > 240) return res.status(400).json({ error: "Enter a step title of at most 240 characters." });
    const task = await models.Task.findOneAndUpdate(
      { _id: req.params.taskId, userId: req.session.userId, completed: false },
      { $push: { steps: { title } } },
      { new: true, runValidators: true },
    );
    if (!task) return res.status(404).json({ error: "An incomplete task was not found." });
    return res.status(201).json({ task });
  }));

  // Replace the unfinished steps with the user's own; finished steps are kept.
  app.put("/api/tasks/:taskId/steps", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ error: "Invalid task ID." });
    const steps = normalizeSteps(req.body?.steps, { min: 1 });
    if (!steps) return res.status(400).json({ error: "Each tiny step needs 1–240 characters." });
    const task = await models.Task.findOne({ _id: req.params.taskId, userId: req.session.userId, completed: false });
    if (!task) return res.status(404).json({ error: "An incomplete task was not found." });
    task.steps = [...task.steps.filter((step) => step.completed), ...steps];
    task.stepsSource = "manual";
    await task.save();
    return res.json({ task });
  }));

  app.delete("/api/tasks/:taskId/steps/:stepId", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId) || !mongoose.isValidObjectId(req.params.stepId)) {
      return res.status(400).json({ error: "Invalid task or step ID." });
    }
    const task = await models.Task.findOneAndUpdate(
      { _id: req.params.taskId, userId: req.session.userId, completed: false, "steps._id": req.params.stepId },
      { $pull: { steps: { _id: req.params.stepId } } },
      { new: true },
    );
    if (!task) return res.status(404).json({ error: "Task or step not found." });
    return res.json({ task });
  }));

  app.patch("/api/tasks/:taskId/steps/:stepId", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId) || !mongoose.isValidObjectId(req.params.stepId)) {
      return res.status(400).json({ error: "Invalid task or step ID." });
    }
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title || title.length > 240) return res.status(400).json({ error: "Enter a step title of at most 240 characters." });
    const task = await models.Task.findOneAndUpdate(
      { _id: req.params.taskId, userId: req.session.userId, "steps._id": req.params.stepId },
      { $set: { "steps.$.title": title } },
      { new: true, runValidators: true },
    );
    if (!task) return res.status(404).json({ error: "Task or step not found." });
    return res.json({ task });
  }));

  app.post("/api/tasks/:taskId/steps/:stepId/complete", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId) || !mongoose.isValidObjectId(req.params.stepId)) {
      return res.status(400).json({ error: "Invalid task or step ID." });
    }
    const dbSession = await mongoose.startSession();
    let result;
    try {
      await dbSession.withTransaction(async () => {
        const task = await models.Task.findOneAndUpdate(
          {
            _id: req.params.taskId,
            userId: req.session.userId,
            "steps._id": req.params.stepId,
            "steps.completed": false,
          },
          { $set: { "steps.$.completed": true, "steps.$.completedAt": new Date() } },
          { new: true, session: dbSession },
        );
        if (!task) {
          result = { status: 404, body: { error: "An incomplete task step was not found." } };
          return;
        }
        const [reward] = await models.Reward.create([{
          userId: req.session.userId,
          taskId: task._id,
          type: "coin",
          amount: 1,
          reason: req.body?.skipped === true ? "Skipped a tiny step" : "Completed a tiny step",
        }], { session: dbSession });
        await models.User.updateOne({ _id: req.session.userId }, { $inc: { coinBalance: 1 } }, { session: dbSession });
        result = { status: 200, body: { task, reward } };
      });
    } finally {
      await dbSession.endSession();
    }
    return res.status(result.status).json(result.body);
  }));

  app.post("/api/tasks/:taskId/complete", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.taskId)) return res.status(400).json({ error: "Invalid task ID." });
    const dbSession = await mongoose.startSession();
    let result;
    try {
      await dbSession.withTransaction(async () => {
        const originalTask = await models.Task.findOne(
          { _id: req.params.taskId, userId: req.session.userId, completed: false },
          { steps: 1 },
          { session: dbSession },
        );
        if (!originalTask) {
          result = { status: 404, body: { error: "An incomplete task was not found." } };
          return;
        }
        const stepRewards = originalTask.steps
          .filter((step) => !step.completed)
          .map(() => ({
            userId: req.session.userId,
            taskId: originalTask._id,
            type: "coin",
            amount: 1,
            reason: "Completed with the full task",
          }));
        const task = await models.Task.findOneAndUpdate(
          { _id: req.params.taskId, userId: req.session.userId, completed: false },
          {
            $set: {
              completed: true,
              completedAt: new Date(),
              "steps.$[].completed": true,
              "steps.$[].completedAt": new Date(),
            },
          },
          { new: true, session: dbSession },
        );
        if (!task) {
          result = { status: 404, body: { error: "An incomplete task was not found." } };
          return;
        }
        const rewards = await models.Reward.create([...stepRewards, {
          userId: req.session.userId,
          taskId: task._id,
          type: "diamond",
          amount: 1,
          reason: "Finished a task",
        }], { session: dbSession, ordered: true });
        await models.User.updateOne(
          { _id: req.session.userId },
          { $inc: { coinBalance: stepRewards.length, diamondBalance: 1 } },
          { session: dbSession },
        );
        result = { status: 200, body: { task, rewards } };
      });
    } finally {
      await dbSession.endSession();
    }
    return res.status(result.status).json(result.body);
  }));

  app.get("/api/focus-sessions", requireAuth, asyncRoute(async (req, res) => {
    const focusSessions = await models.FocusSession.find({ userId: req.session.userId });
    return res.json({ focusSessions });
  }));

  app.post("/api/focus-sessions", requireAuth, asyncRoute(async (req, res) => {
    const { taskId, estimatedMinutes } = req.body ?? {};
    if (!mongoose.isValidObjectId(taskId)) return res.status(400).json({ error: "Invalid task ID." });
    const task = await models.Task.findOne({ _id: taskId, userId: req.session.userId });
    if (!task) return res.status(404).json({ error: "Task not found." });
    const focusSession = await models.FocusSession.create({
      userId: req.session.userId,
      taskId,
      estimatedMinutes,
    });
    return res.status(201).json({ focusSession });
  }));

  app.patch("/api/focus-sessions/:sessionId", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.sessionId)) return res.status(400).json({ error: "Invalid session ID." });
    const status = req.body?.status;
    if (!["completed", "abandoned"].includes(status)) return res.status(400).json({ error: "Invalid session status." });
    const focusSession = await models.FocusSession.findOneAndUpdate(
      { _id: req.params.sessionId, userId: req.session.userId, status: "active" },
      { $set: { status, endedAt: new Date() } },
      { new: true, runValidators: true },
    );
    if (!focusSession) return res.status(404).json({ error: "Active session not found." });
    return res.json({ focusSession });
  }));

  app.get("/api/notifications", requireAuth, asyncRoute(async (req, res) => {
    const notifications = await models.Notification.find({ userId: req.session.userId });
    return res.json({ notifications });
  }));

  app.post("/api/notifications", requireAuth, asyncRoute(async (req, res) => {
    const { taskId, type, message, scheduledAt } = req.body ?? {};
    if (taskId && !mongoose.isValidObjectId(taskId)) return res.status(400).json({ error: "Invalid task ID." });
    if (taskId && !(await models.Task.exists({ _id: taskId, userId: req.session.userId }))) {
      return res.status(404).json({ error: "Task not found." });
    }
    const notification = await models.Notification.create({
      userId: req.session.userId,
      taskId: taskId || null,
      type,
      message,
      scheduledAt: scheduledAt || null,
    });
    return res.status(201).json({ notification });
  }));

  app.patch("/api/notifications/:notificationId/read", requireAuth, asyncRoute(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.notificationId)) return res.status(400).json({ error: "Invalid notification ID." });
    const notification = await models.Notification.findOneAndUpdate(
      { _id: req.params.notificationId, userId: req.session.userId },
      { $set: { readAt: new Date() } },
      { new: true, runValidators: true },
    );
    if (!notification) return res.status(404).json({ error: "Notification not found." });
    return res.json({ notification });
  }));

  app.get("/api/rewards", requireAuth, asyncRoute(async (req, res) => {
    const rewards = await models.Reward.find({ userId: req.session.userId });
    return res.json({ rewards });
  }));

  registerLongGoals(app, { requireAuth, asyncRoute, models });

  app.use((error, _req, res, _next) => {
    if (error instanceof StepGenerationError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    if (error?.name === "ValidationError" || error?.name === "CastError") {
      return res.status(400).json({ error: "The submitted data is invalid." });
    }
    if (error?.code === 11000) return res.status(409).json({ error: "A record with that value already exists." });
    console.error(error);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}

export { MongoStore };