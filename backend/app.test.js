// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { StepGenerationError } from "./services/step-generator.js";

function fakeModels() {
  const users = [];
  const tasks = [];
  const dailyTasks = [];

  return {
    users,
    tasks,
    dailyTasks,
    User: {
      async create(fields) {
        if (users.some((user) => user.email === fields.email)) {
          const error = new Error("Duplicate email");
          error.code = 11000;
          throw error;
        }
        const user = {
          _id: new mongoose.Types.ObjectId(),
          coinBalance: 0,
          diamondBalance: 0,
          featureTourCompleted: false,
          dailyStartTimes: [],
          timezone: null,
          ...fields,
        };
        users.push(user);
        return user;
      },
      findOne({ email }) {
        return { select: async () => users.find((user) => user.email === email) ?? null };
      },
      async findById(id) {
        return users.find((user) => user._id.toString() === id) ?? null;
      },
      async findByIdAndUpdate(id, update) {
        const user = users.find((item) => item._id.toString() === id) ?? null;
        if (user) Object.assign(user, update.$set);
        return user;
      },
    },
    Task: {
      async find(query) {
        return tasks.filter((task) =>
          task.userId.toString() === query.userId.toString() &&
          (!Object.hasOwn(query, "deletedAt") || !task.deletedAt) &&
          (!query.$or || !task.dailyTaskId || query.$or.some((filter) => filter.occurrenceDate === task.occurrenceDate)));
      },
      async create(fields) {
        if (fields.dailyTaskId && tasks.some((task) =>
          task.userId.toString() === fields.userId.toString() &&
          task.dailyTaskId.toString() === fields.dailyTaskId.toString() &&
          task.occurrenceDate === fields.occurrenceDate)) {
          const error = new Error("Duplicate daily task occurrence");
          error.code = 11000;
          throw error;
        }
        const task = { _id: new mongoose.Types.ObjectId(), ...fields };
        tasks.push(task);
        return task;
      },
      async findOne(query) {
        return tasks.find((task) =>
          (!query._id || task._id.toString() === query._id.toString()) &&
          task.userId.toString() === query.userId.toString() &&
          (!query.dailyTaskId || (Object.hasOwn(query.dailyTaskId, "$ne")
            ? Boolean(task.dailyTaskId)
            : task.dailyTaskId?.toString() === query.dailyTaskId.toString())) &&
          (!query.occurrenceDate || task.occurrenceDate === query.occurrenceDate)) ?? null;
      },
      async findOneAndUpdate({ _id, userId }, update) {
        const task = tasks.find((item) => item._id.toString() === _id && item.userId.toString() === userId.toString()) ?? null;
        if (task) Object.assign(task, update.$set);
        return task;
      },
      async findOneAndDelete({ _id, userId }) {
        const index = tasks.findIndex((item) => item._id.toString() === _id && item.userId.toString() === userId.toString());
        return index < 0 ? null : tasks.splice(index, 1)[0];
      },
    },
    DailyTask: {
      async find({ userId }) {
        return dailyTasks.filter((item) => item.userId.toString() === userId.toString());
      },
      async insertMany(records) {
        const inserted = records.map((record) => ({ _id: new mongoose.Types.ObjectId(), ...record }));
        dailyTasks.push(...inserted);
        return inserted;
      },
      async findOneAndDelete({ _id, userId }) {
        const index = dailyTasks.findIndex((item) => item._id.toString() === _id && item.userId.toString() === userId.toString());
        return index < 0 ? null : dailyTasks.splice(index, 1)[0];
      },
    },
    FocusSession: {},
    Notification: {},
    Reward: {},
  };
}

describe("Pinku authentication and user data", () => {
  let server;
  let baseUrl;
  let models;
  let databaseState;
  let stepGenerator;

  beforeEach(async () => {
    models = fakeModels();
    databaseState = 1;
    stepGenerator = vi.fn(async () => [
      { title: "Open the task file", completed: false, completedAt: null },
      { title: "Complete the first tiny part", completed: false, completedAt: null },
      { title: "Check the task is started", completed: false, completedAt: null },
    ]);
    const app = createApp({
      sessionSecret: "test-secret-with-at-least-thirty-two-characters",
      appOrigin: "http://localhost:5173",
      getDatabaseState: () => databaseState,
      models,
      stepGenerator,
    });
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });

  async function request(path, { method = "GET", body, cookie, origin = "http://localhost:5173" } = {}) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { "content-type": "application/json" } : {}),
        ...(cookie ? { cookie } : {}),
        ...(origin ? { origin } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = response.status === 204 ? null : await response.json();
    return { response, payload, cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }

  async function signup(email, displayName = "Pinku user") {
    return request("/api/auth/signup", {
      method: "POST",
      body: { email, displayName, password: "safe-passphrase-123" },
    });
  }

  it("validates signup, hashes passwords, and maintains a signed-in session", async () => {
    const invalid = await request("/api/auth/signup", {
      method: "POST",
      body: { email: "not-an-email", displayName: "Pinku", password: "short" },
    });
    expect(invalid.response.status).toBe(400);

    const created = await signup("  person@example.com ");
    expect(created.response.status).toBe(201);
    expect(created.payload.user.email).toBe("person@example.com");
    expect(created.payload.user).not.toHaveProperty("passwordHash");
    expect(created.payload.user.featureTourCompleted).toBe(false);
    expect(models.users[0].passwordHash).not.toBe("safe-passphrase-123");
    expect(models.users[0].passwordHash).toMatch(/^\$argon2id\$/);
    const duplicate = await signup("PERSON@example.com");
    expect(duplicate.response.status).toBe(409);

    const me = await request("/api/auth/me", { cookie: created.cookie });
    expect(me.response.status).toBe(200);
    expect(me.payload.user.displayName).toBe("Pinku user");

    await request("/api/auth/logout", { method: "POST", cookie: created.cookie });
    const signedOut = await request("/api/auth/me", { cookie: created.cookie });
    expect(signedOut.response.status).toBe(401);

    const loggedIn = await request("/api/auth/login", {
      method: "POST",
      body: { email: "PERSON@example.com", password: "safe-passphrase-123" },
    });
    expect(loggedIn.response.status).toBe(200);
    expect(loggedIn.payload.user.displayName).toBe("Pinku user");
    expect(loggedIn.payload.user.featureTourCompleted).toBe(false);
    expect(loggedIn.payload.user).not.toHaveProperty("passwordHash");
  });

  it("saves feature-tour completion only for the signed-in user", async () => {
    const firstUser = await signup("tour-first@example.com");
    const secondUser = await signup("tour-second@example.com");

    const completed = await request("/api/auth/feature-tour/complete", {
      method: "POST",
      cookie: firstUser.cookie,
    });
    expect(completed.response.status).toBe(200);
    expect(completed.payload.user.featureTourCompleted).toBe(true);
    expect(models.users[0].featureTourCompleted).toBe(true);

    const firstUserSession = await request("/api/auth/me", { cookie: firstUser.cookie });
    const secondUserSession = await request("/api/auth/me", { cookie: secondUser.cookie });
    expect(firstUserSession.payload.user.featureTourCompleted).toBe(true);
    expect(secondUserSession.payload.user.featureTourCompleted).toBe(false);
  });

  it("uses a generic error for incorrect credentials and rejects untrusted origins", async () => {
    const created = await signup("reader@example.com");
    const wrongPassword = await request("/api/auth/login", {
      method: "POST",
      body: { email: "reader@example.com", password: "incorrect-password" },
    });
    expect(wrongPassword.response.status).toBe(401);
    expect(wrongPassword.payload.error).toBe("Email or password is incorrect.");

    const blocked = await request("/api/auth/signup", {
      method: "POST",
      origin: "https://untrusted.example",
      body: { email: "other@example.com", displayName: "Other", password: "safe-passphrase-123" },
    });
    expect(blocked.response.status).toBe(403);
    expect(created.response.status).toBe(201);
  });

  it("scopes tasks to the session user instead of a client-supplied user ID", async () => {
    const firstUser = await signup("first@example.com", "First");
    const secondUser = await signup("second@example.com", "Second");
    const createdTask = await request("/api/tasks", {
      method: "POST",
      cookie: firstUser.cookie,
      body: {
        title: "First user's task",
        priority: "High",
        priorityStars: 4,
        estimatedMinutes: 20,
        steps: [],
        userId: models.users[1]._id,
      },
    });
    expect(createdTask.response.status).toBe(201);
    expect(createdTask.payload.task.userId.toString()).toBe(models.users[0]._id.toString());
    expect(createdTask.payload.task.priorityStars).toBe(4);

    const invalidPriority = await request("/api/tasks", {
      method: "POST",
      cookie: firstUser.cookie,
      body: { title: "Invalid priority", priorityStars: 6, estimatedMinutes: 20, steps: [] },
    });
    expect(invalidPriority.response.status).toBe(400);

    const changedPriority = await request(`/api/tasks/${createdTask.payload.task._id}`, {
      method: "PATCH",
      cookie: firstUser.cookie,
      body: { priorityStars: 2 },
    });
    expect(changedPriority.response.status).toBe(200);
    expect(changedPriority.payload.task.priorityStars).toBe(2);

    const firstList = await request("/api/tasks", { cookie: firstUser.cookie });
    const secondList = await request("/api/tasks", { cookie: secondUser.cookie });
    expect(firstList.payload.tasks).toHaveLength(1);
    expect(secondList.payload.tasks).toHaveLength(0);

    const otherUserUpdate = await request(`/api/tasks/${createdTask.payload.task._id}`, {
      method: "PATCH",
      cookie: secondUser.cookie,
      body: { title: "stolen" },
    });
    expect(otherUserUpdate.response.status).toBe(404);
  });

  it("generates and saves steps once, skips generation for supplied steps", async () => {
    const user = await signup("steps@example.com");

    const generated = await request("/api/tasks", {
      method: "POST",
      cookie: user.cookie,
      body: { title: "Write a short letter", estimatedMinutes: 18, priorityStars: 3 },
    });
    expect(generated.response.status).toBe(201);
    expect(generated.payload.task.steps.map((step) => step.title)).toEqual([
      "Open the task file",
      "Complete the first tiny part",
      "Check the task is started",
    ]);
    expect(stepGenerator).toHaveBeenCalledTimes(1);

    const supplied = await request("/api/tasks", {
      method: "POST",
      cookie: user.cookie,
      body: {
        title: "Use my own plan",
        estimatedMinutes: 10,
        steps: [
          { title: "Choose one first item", completed: false },
          { title: "Do that item", completed: false },
          { title: "Pause and check in", completed: false },
        ],
      },
    });
    expect(supplied.response.status).toBe(201);
    expect(supplied.payload.task.steps.map((step) => step.title)).toEqual([
      "Choose one first item",
      "Do that item",
      "Pause and check in",
    ]);
    expect(stepGenerator).toHaveBeenCalledTimes(1);
  });

  it("previews generated steps without saving a task and persists that preview without regenerating", async () => {
    const user = await signup("step-preview@example.com");

    const preview = await request("/api/tasks/preview-steps", {
      method: "POST",
      cookie: user.cookie,
      body: { title: "Write a short letter", estimatedMinutes: 18 },
    });
    expect(preview.response.status).toBe(200);
    expect(preview.payload.steps.map((step) => step.title)).toEqual([
      "Open the task file",
      "Complete the first tiny part",
      "Check the task is started",
    ]);
    expect(models.tasks).toHaveLength(0);
    expect(stepGenerator).toHaveBeenCalledTimes(1);

    const saved = await request("/api/tasks", {
      method: "POST",
      cookie: user.cookie,
      body: {
        title: "Write a short letter",
        estimatedMinutes: 18,
        steps: preview.payload.steps.map(({ title }) => ({ title })),
        stepsSource: "ai",
      },
    });
    expect(saved.response.status).toBe(201);
    expect(saved.payload.task.steps.map((step) => step.title)).toEqual(preview.payload.steps.map((step) => step.title));
    expect(saved.payload.task.stepsSource).toBe("ai");
    expect(stepGenerator).toHaveBeenCalledTimes(1);
  });

  it("returns a clear error and does not save a task when step generation fails", async () => {
    const user = await signup("step-error@example.com");
    stepGenerator.mockRejectedValueOnce(
      new StepGenerationError("AI step generation is rate-limited. Please try again later."),
    );

    const result = await request("/api/tasks/preview-steps", {
      method: "POST",
      cookie: user.cookie,
      body: { title: "Write a short letter", estimatedMinutes: 18 },
    });

    expect(result.response.status).toBe(503);
    expect(result.payload.error).toMatch(/rate-limited/i);
    expect(models.tasks).toHaveLength(0);
  });

  it("rejects invalid generated step data without passing it to MongoDB", async () => {
    const user = await signup("invalid-steps@example.com");
    stepGenerator.mockResolvedValueOnce("check error");

    const result = await request("/api/tasks", {
      method: "POST",
      cookie: user.cookie,
      body: { title: "Write a short letter", estimatedMinutes: 18 },
    });

    expect(result.response.status).toBe(502);
    expect(result.payload.error).toMatch(/invalid task steps/i);
    expect(models.tasks).toHaveLength(0);
  });

  it("reports readiness only when MongoDB is connected", async () => {
    const ready = await request("/api/health");
    expect(ready.response.status).toBe(200);
    expect(ready.payload.database).toBe("connected");
    databaseState = 0;
    const disconnected = await request("/api/health");
    expect(disconnected.response.status).toBe(503);
    expect(disconnected.payload.database).toBe("disconnected");
  });

  it("saves validated daily reminder times and timezone per signed-in user", async () => {
    const firstUser = await signup("schedule@example.com");
    const secondUser = await signup("other-schedule@example.com");
    const saved = await request("/api/preferences", {
      method: "PATCH",
      cookie: firstUser.cookie,
      body: { dailyStartTimes: ["09:00", "18:00"], timezone: "Asia/Dhaka" },
    });
    expect(saved.response.status).toBe(200);
    expect(saved.payload).toEqual({ dailyStartTimes: ["09:00", "18:00"], timezone: "Asia/Dhaka" });

    const loaded = await request("/api/preferences", { cookie: firstUser.cookie });
    expect(loaded.payload).toEqual(saved.payload);
    const isolated = await request("/api/preferences", { cookie: secondUser.cookie });
    expect(isolated.payload.dailyStartTimes).toEqual([]);

    const duplicateTime = await request("/api/preferences", {
      method: "PATCH",
      cookie: firstUser.cookie,
      body: { dailyStartTimes: ["09:00", "09:00"], timezone: "Asia/Dhaka" },
    });
    expect(duplicateTime.response.status).toBe(400);

    const invalidZone = await request("/api/preferences", {
      method: "PATCH",
      cookie: firstUser.cookie,
      body: { dailyStartTimes: ["25:00"], timezone: "Not/A_Zone" },
    });
    expect(invalidZone.response.status).toBe(400);
  });

  it("restores daily task APIs and creates one occurrence per local day", async () => {
    const user = await signup("daily-tasks@example.com");
    const otherUser = await signup("other-daily-tasks@example.com");
    const created = await request("/api/daily-tasks", {
      method: "POST",
      cookie: user.cookie,
      body: { titles: ["3 meals", "Brushing", "Shower"] },
    });
    expect(created.response.status).toBe(201);
    expect(created.payload.dailyTasks.map((item) => item.title)).toEqual(["3 meals", "Brushing", "Shower"]);

    const invalid = await request("/api/daily-tasks", {
      method: "POST",
      cookie: user.cookie,
      body: { titles: ["Brushing", ""] },
    });
    expect(invalid.response.status).toBe(400);

    const isolated = await request("/api/daily-tasks", { cookie: otherUser.cookie });
    expect(isolated.payload.dailyTasks).toEqual([]);

    const today = await request("/api/tasks?timezone=Asia%2FDhaka", { cookie: user.cookie });
    expect(today.response.status).toBe(200);
    expect(today.payload.tasks).toHaveLength(3);
    expect(today.payload.tasks.every((task) => task.dailyTaskId && task.occurrenceDate)).toBe(true);
    expect(stepGenerator).not.toHaveBeenCalled();

    const repeatedLoad = await request("/api/tasks?timezone=Asia%2FDhaka", { cookie: user.cookie });
    expect(repeatedLoad.payload.tasks).toHaveLength(3);
    expect(models.tasks).toHaveLength(3);

    const occurrence = today.payload.tasks.find((task) => task.title === "Brushing");
    const dismissed = await request(`/api/tasks/${occurrence._id}`, { method: "DELETE", cookie: user.cookie });
    expect(dismissed.response.status).toBe(204);
    const afterDismissal = await request("/api/tasks?timezone=Asia%2FDhaka", { cookie: user.cookie });
    expect(afterDismissal.payload.tasks.map((task) => task.title)).not.toContain("Brushing");
    expect(models.tasks).toHaveLength(3);
    expect(models.tasks.find((task) => task._id.toString() === occurrence._id.toString()).deletedAt).toBeInstanceOf(Date);

    const definition = created.payload.dailyTasks.find((item) => item.title === "3 meals");
    const removedDefinition = await request(`/api/daily-tasks/${definition._id}`, { method: "DELETE", cookie: user.cookie });
    expect(removedDefinition.response.status).toBe(204);
    const afterDefinitionRemoval = await request("/api/tasks?timezone=Asia%2FDhaka", { cookie: user.cookie });
    expect(afterDefinitionRemoval.payload.tasks.map((task) => task.title)).toContain("3 meals");
    models.tasks.find((task) => task.dailyTaskId.toString() === definition._id.toString()).occurrenceDate = "2000-01-01";
    expect((await request("/api/tasks?timezone=Asia%2FDhaka", { cookie: user.cookie })).payload.tasks).toHaveLength(1);
    expect(models.tasks).toHaveLength(3);
  });
});
