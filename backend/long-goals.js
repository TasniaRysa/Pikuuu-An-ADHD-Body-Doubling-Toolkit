// Long-term targets: database model, AI checkpoint splitting, daily planning and rewards.
import mongoose from "mongoose";
import { StepGenerationError } from "./services/step-generator.js";

const checkpointSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 240 }, // "{n}" = today's share of total
  kind: { type: String, enum: ["once", "daily", "weekly"], default: "once" },
  total: { type: Number, default: null }, // for countable goals, e.g. 60000 pages
  amount: { type: Number, default: 0 }, // counted so far
  from: { type: Number, default: 0 }, // phase window, as % of the time until the deadline
  to: { type: Number, default: 100 },
  done: { type: Number, default: 0 },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
  taskDay: { type: String, default: null },
  taskAmount: { type: Number, default: 0 },
  lastDoneDay: { type: String, default: null },
});

const longGoalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 240 },
  questions: { type: [String], default: [] },
  answers: { type: [String], default: [] },
  deadline: { type: String, default: null }, // YYYY-MM-DD
  startDay: { type: String, default: null },
  doneDays: { type: [String], default: [] },
  checkpoints: { type: [checkpointSchema], default: [] },
  approved: { type: Boolean, default: false },
  lastAddedDay: { type: String, default: null },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
  reward: { coins: { type: Number, default: 0 }, diamonds: { type: Number, default: 0 } },
  chestSeen: { type: Boolean, default: false },
}, { timestamps: true });

export const LongGoal = mongoose.models.LongGoal ?? mongoose.model("LongGoal", longGoalSchema);

const AI_TIME_LIMIT = 120_000; // for the whole request, including the retry

async function askAI(instructions, data) {
  const { OPENROUTER_API_KEY: key, OPENROUTER_MODEL: model } = process.env;
  if (!key || !model) throw new StepGenerationError("AI is not configured. You can add plan items yourself.");
  const signal = AbortSignal.timeout(AI_TIME_LIMIT);
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal,
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [{ role: "system", content: instructions }, { role: "user", content: JSON.stringify(data) }] }),
      });
      if (!response.ok) throw new Error(`OpenRouter ${response.status}: ${await response.text()}`);
      const content = (await response.json()).choices?.[0]?.message?.content;
      if (!content) throw new SyntaxError("The AI returned an empty reply.");
      return JSON.parse(content.replace(/```(json)?/g, "").trim());
    } catch (error) {
      console.error(error);
      if (signal.aborted) throw new StepGenerationError("The AI took longer than 2 minutes. Try again or add plan items yourself.", 504);
      // A broken or empty reply often works on a second try.
      if (error instanceof SyntaxError && attempt === 1) continue;
      throw new StepGenerationError("The AI couldn't do that just now. Try again or add plan items yourself.", 502);
    }
  }
}

const QUESTIONS_PROMPT = 'You plan long-term goals. Ask at most 4 short questions whose answers you need to build a realistic plan for this goal (for example subjects, exam dates, weak areas, hours per day, current level). If the goal is ambiguous or may already be impossible, ask about that. Do not ask for the deadline. Return only JSON: {"questions":["..."]}';

const PLAN_PROMPT = `Build a realistic plan for a long-term goal, using the answers and deadline. Item kinds:
"once": a setup or milestone action done a single time, in order.
"daily": work that repeats. Several daily items rotate, one per day, so give one per subject or area.
"weekly": a weekly check, such as a mock exam or review.
"from" and "to" (0-100) are the part of the timeline when an item applies, so you can have phases like learn, practise, revise.
For a countable goal (pages, km), use one daily item with "total" set to the whole amount and {n} in the title where today's amount goes, e.g. "Read {n} pages". Never calculate the daily amount yourself.
Titles start with a verb, are specific, and have at most 12 words. Do not invent facts about the user. At most 25 items.
Return only JSON: {"items":[{"title":"...","kind":"once|daily|weekly","from":0,"to":100,"total":null}]}`;

function cleanItems(values) {
  if (!Array.isArray(values) || !values.length || values.length > 60) return null;
  const percent = (value, fallback) => Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback;
  const items = values.map((value) => ({
    _id: value?._id,
    title: typeof value?.title === "string" ? value.title.trim() : "",
    kind: ["daily", "weekly"].includes(value?.kind) ? value.kind : "once",
    total: value?.kind === "daily" && Number(value.total) > 0 ? Math.ceil(Number(value.total)) : null,
    from: percent(value?.from, 0),
    to: percent(value?.to, 100),
  }));
  return items.every((item) => item.title && item.title.length <= 240) ? items : null;
}

const cleanTexts = (values) => (Array.isArray(values) ? values : []).slice(0, 4).map((value) => String(value ?? "").trim().slice(0, 1000));
const validDay = (day) => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day));
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

export function registerLongGoals(app, { requireAuth, asyncRoute, models }) {
  const Goal = models.LongGoal ?? LongGoal;

  async function findGoal(req, res) {
    const goal = mongoose.isValidObjectId(req.params.goalId)
      && await Goal.findOne({ _id: req.params.goalId, userId: req.session.userId });
    if (!goal) res.status(404).json({ error: "Target not found." });
    return goal;
  }

  app.get("/api/long-goals", requireAuth, asyncRoute(async (req, res) => {
    res.json({ goals: await Goal.find({ userId: req.session.userId }) });
  }));

  app.post("/api/long-goals", requireAuth, asyncRoute(async (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    if (!title || title.length > 240) return res.status(400).json({ error: "Name your target in 1–240 characters." });
    res.status(201).json({ goal: await Goal.create({ userId: req.session.userId, title }) });
  }));

  app.post("/api/long-goals/:goalId/questions", requireAuth, asyncRoute(async (req, res) => {
    const goal = await findGoal(req, res);
    if (!goal) return;
    const result = await askAI(QUESTIONS_PROMPT, { goal: goal.title });
    const fresh = await findGoal(req, res); // it may have changed while the AI was working
    if (!fresh) return;
    fresh.questions = cleanTexts(result.questions).filter(Boolean);
    fresh.answers = [];
    await fresh.save();
    res.json({ goal: fresh });
  }));

  const planning = new Set(); // goals whose plan is being built right now

  app.post("/api/long-goals/:goalId/plan", requireAuth, asyncRoute(async (req, res) => {
    const goal = await findGoal(req, res);
    if (!goal) return;
    const { day, deadline } = req.body ?? {};
    if (goal.approved) return res.status(409).json({ error: "This plan is already approved." });
    if (!validDay(day) || !validDay(deadline) || deadline < day) return res.status(400).json({ error: "Pick a deadline that hasn't passed." });
    const id = String(goal._id);
    if (planning.has(id)) return res.status(409).json({ error: "This plan is still being built. Please wait." });
    planning.add(id);
    try {
      const answers = cleanTexts(req.body.answers);
      const result = await askAI(PLAN_PROMPT, {
        goal: goal.title, today: day, deadline, daysAvailable: daysBetween(day, deadline) + 1,
        answers: goal.questions.map((question, index) => ({ question, answer: answers[index] ?? "" })),
      });
      const items = cleanItems(result.items);
      if (!items) throw new StepGenerationError("The AI returned an unusable plan. Please try again.", 502);
      // Save to a fresh copy: the goal may have been edited or deleted during the wait.
      const fresh = await findGoal(req, res);
      if (!fresh) return;
      if (fresh.approved) return res.status(409).json({ error: "This plan is already approved." });
      fresh.deadline = deadline;
      fresh.answers = answers;
      fresh.checkpoints = items.map(({ _id, ...item }) => item);
      await fresh.save();
      res.json({ goal: fresh });
    } finally {
      planning.delete(id);
    }
  }));

  // Save the user's own edits. Existing items keep their progress; finished ones are kept.
  app.put("/api/long-goals/:goalId/checkpoints", requireAuth, asyncRoute(async (req, res) => {
    const goal = await findGoal(req, res);
    if (!goal) return;
    const items = cleanItems(req.body?.items);
    if (!items || goal.completed) return res.status(400).json({ error: "Add at least one plan item (up to 60)." });
    goal.checkpoints = [
      ...goal.checkpoints.filter((item) => item.completed),
      ...items.map(({ _id, ...changes }) => {
        const old = _id && goal.checkpoints.find((item) => !item.completed && String(item._id) === String(_id));
        return old ? Object.assign(old, changes) : changes;
      }),
    ];
    await goal.save();
    res.json({ goal });
  }));

  app.post("/api/long-goals/:goalId/approve", requireAuth, asyncRoute(async (req, res) => {
    const goal = await findGoal(req, res);
    if (!goal) return;
    const { day, deadline } = req.body ?? {};
    if (!validDay(day)) return res.status(400).json({ error: "Invalid day." });
    if (!goal.checkpoints.length) return res.status(400).json({ error: "Add plan items first." });
    if (deadline) goal.deadline = deadline;
    const repeats = goal.checkpoints.some((item) => item.kind !== "once");
    if (repeats && (!validDay(goal.deadline) || goal.deadline < day)) return res.status(400).json({ error: "Pick a deadline that hasn't passed." });
    goal.approved = true;
    goal.startDay = day;
    await goal.save();
    res.json({ goal });
  }));

  // Records finished goal tasks, then puts today's share of each plan on the task list.
  app.post("/api/long-goals/sync", requireAuth, asyncRoute(async (req, res) => {
    const { day } = req.body ?? {};
    if (!validDay(day)) return res.status(400).json({ error: "Invalid day." });
    const userId = req.session.userId;
    let added = 0;
    let removed = 0;
    let tagged = 0;
    let rewarded = false;

    for (const found of await Goal.find({ userId, approved: true, completed: false })) {
      for (const item of found.checkpoints) {
        if (!item.taskId) continue;
        const task = await models.Task.findOne({ _id: item.taskId, userId });
        if (task && !task.completed) continue;
        const update = { $set: { "checkpoints.$.taskId": null } };
        if (task) {
          const amount = item.amount + item.taskAmount;
          const over = item.kind === "once" || (item.total && amount >= item.total);
          Object.assign(update.$set, { "checkpoints.$.amount": amount, "checkpoints.$.done": item.done + 1, "checkpoints.$.lastDoneDay": item.taskDay ?? day });
          if (over) Object.assign(update.$set, { "checkpoints.$.completed": true, "checkpoints.$.completedAt": new Date() });
          if (item.kind === "daily") update.$addToSet = { doneDays: item.taskDay };
        }
        // Matching on taskId means a finished task is only counted once.
        await Goal.updateOne({ _id: found._id, checkpoints: { $elemMatch: { _id: item._id, taskId: item.taskId } } }, update);
      }

      const goal = await Goal.findOne({ _id: found._id, userId });
      // Tasks added before this flag existed are marked here.
      const linked = goal.checkpoints.map((item) => item.taskId).filter(Boolean);
      if (linked.length) {
        const marked = await models.Task.updateMany({ _id: { $in: linked }, userId, fromLongGoal: { $ne: true } }, { $set: { fromLongGoal: true } });
        tagged += marked?.modifiedCount ?? 0;
      }
      const remove = async (item) => {
        const result = await models.Task.deleteOne({ _id: item.taskId, userId, completed: false });
        removed += result.deletedCount;
        await Goal.updateOne({ _id: goal._id, "checkpoints._id": item._id }, { $set: { "checkpoints.$.taskId": null } });
      };

      const repeats = goal.checkpoints.some((item) => item.kind !== "once");
      const allDone = goal.checkpoints.every((item) => item.completed);
      if (allDone || (repeats && goal.deadline && day > goal.deadline)) {
        for (const item of goal.checkpoints) if (item.taskId && item.kind !== "once") await remove(item);
        const daily = goal.checkpoints.some((item) => item.kind === "daily");
        const days = daily && goal.deadline ? daysBetween(goal.startDay, goal.deadline) + 1 : 0;
        // The chest is for following the plan: everything finished, or at least half the days.
        const earned = allDone || goal.doneDays.length >= Math.ceil(days / 2) && goal.doneDays.length > 0;
        const finished = goal.checkpoints.reduce((sum, item) => sum + item.done, 0);
        const reward = earned ? { coins: Math.max(10, finished * 10), diamonds: 100, crests: 1 } : { coins: 0, diamonds: 0, crests: 0 };
        const claim = await Goal.updateOne({ _id: goal._id, completed: false }, { $set: { completed: true, completedAt: new Date(), reward, chestSeen: !earned } });
        if (claim.modifiedCount && earned) {
          const reason = `Finished long-term target: ${goal.title}`.slice(0, 240);
          await models.Reward.create({ userId, type: "coin", amount: reward.coins, reason });
          await models.Reward.create({ userId, type: "diamond", amount: reward.diamonds, reason });
          await models.Reward.create({ userId, type: "crest", amount: reward.crests, reason });
          await models.User.updateOne({ _id: userId }, { $inc: { coinBalance: reward.coins, diamondBalance: reward.diamonds } });
          rewarded = true;
        }
        continue;
      }

      const claim = await Goal.updateOne({ _id: goal._id, lastAddedDay: { $ne: day } }, { $set: { lastAddedDay: day } });
      if (!claim.modifiedCount) continue;

      // Yesterday's unfinished daily work is replaced, so it never piles up.
      for (const item of goal.checkpoints) {
        if (item.kind === "daily" && item.taskId && item.taskDay !== day) {
          await remove(item);
          item.taskId = null;
        }
      }

      const span = goal.deadline ? Math.max(1, daysBetween(goal.startDay ?? day, goal.deadline)) : 1;
      const elapsed = goal.deadline ? Math.min(100, (daysBetween(goal.startDay ?? day, day) / span) * 100) : 0;
      const open = goal.checkpoints.filter((item) => !item.completed);
      const inPhase = (item) => elapsed >= item.from && elapsed <= item.to;
      const pool = (kind) => {
        const all = open.filter((item) => item.kind === kind);
        return all.some(inPhase) ? all.filter(inPhase) : all;
      };

      const daily = pool("daily");
      // Counted items come every day; the others rotate, least practised first.
      const [rotating] = daily.filter((item) => !item.total)
        .sort((a, b) => a.done - b.done || String(a.taskDay ?? "").localeCompare(String(b.taskDay ?? "")));
      const once = open.find((item) => item.kind === "once");
      const weekly = open.filter((item) => item.kind === "weekly" && inPhase(item)
        && daysBetween(item.lastDoneDay ?? goal.startDay, day) >= (item.lastDoneDay ? 7 : 6));

      for (const item of [once, ...daily.filter((entry) => entry.total), rotating, ...weekly]) {
        if (!item || item.taskId) continue;
        const daysLeft = goal.deadline ? Math.max(1, daysBetween(day, goal.deadline) + 1) : 1;
        const share = item.total ? Math.ceil((item.total - item.amount) / daysLeft) : 0;
        const title = item.title.replaceAll("{n}", String(share)).slice(0, 240);
        const task = await models.Task.create({ userId, title, estimatedMinutes: 25, steps: [{ title }], stepsSource: "manual", fromLongGoal: true });
        await Goal.updateOne({ _id: goal._id, "checkpoints._id": item._id }, { $set: { "checkpoints.$.taskId": task._id, "checkpoints.$.taskDay": day, "checkpoints.$.taskAmount": share } });
        added += 1;
      }
    }
    res.json({ goals: await Goal.find({ userId }), added, removed, tagged, rewarded });
  }));

  app.post("/api/long-goals/:goalId/seen", requireAuth, asyncRoute(async (req, res) => {
    const goal = await findGoal(req, res);
    if (!goal) return;
    goal.chestSeen = true;
    await goal.save();
    res.json({ goal });
  }));

  // Tasks already added from this target stay on the list.
  app.delete("/api/long-goals/:goalId", requireAuth, asyncRoute(async (req, res) => {
    const goal = await findGoal(req, res);
    if (!goal) return;
    await Goal.deleteOne({ _id: goal._id });
    res.sendStatus(204);
  }));
}