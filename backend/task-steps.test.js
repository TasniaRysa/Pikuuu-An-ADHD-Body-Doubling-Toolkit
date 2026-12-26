// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import Task from "./models/Task.js";
import { normalizeSteps } from "./services/step-generator.js";

const userId = new mongoose.Types.ObjectId();
const origin = "http://localhost:5173";

describe("task and step routes", () => {
  const calls = {};
  let server;
  let url;
  let cookie;
  let task;

  beforeAll(async () => {
    const record = (name, result) => async (...args) => { calls[name] = args; return result(); };
    const app = createApp({
      sessionSecret: "test-secret-with-at-least-thirty-two-characters",
      models: {
        User: { async create(fields) { return { _id: userId, ...fields }; } },
        Task: {
          findOne: record("findOne", () => task),
          findOneAndUpdate: record("update", () => task),
          findOneAndDelete: record("delete", () => task),
        },
        FocusSession: { deleteMany: record("sessions", () => ({})) },
        Notification: { deleteMany: record("notices", () => ({})) },
        Reward: {},
      },
    });
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    url = `http://127.0.0.1:${server.address().port}`;
    const signup = await send("POST", "/api/auth/signup", { displayName: "A", email: "a@b.co", password: "safe-passphrase-123" });
    cookie = signup.headers.get("set-cookie").split(";")[0];
  });

  afterAll(() => server.close());

  const send = (method, path, body) => fetch(url + path, {
    method,
    headers: { origin, "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  it("has no upper limit on the number of steps", () => {
    expect(normalizeSteps(Array.from({ length: 500 }, (_, i) => `Step ${i}`))).toHaveLength(500);
  });

  it("deletes only the signed-in user's task and its linked records", async () => {
    task = {};
    const id = new mongoose.Types.ObjectId().toString();
    expect((await send("DELETE", `/api/tasks/${id}`)).status).toBe(204);
    const owned = { _id: id, userId: userId.toString() };
    expect(calls.delete[0]).toEqual(owned);
    expect(calls.sessions[0]).toEqual({ taskId: id, userId: userId.toString() });
    task = null;
    expect((await send("DELETE", `/api/tasks/${id}`)).status).toBe(404);
  });

  it("adds and deletes a step", async () => {
    task = {};
    const id = new mongoose.Types.ObjectId().toString();
    expect((await send("POST", `/api/tasks/${id}/steps`, { title: " New " })).status).toBe(201);
    expect(calls.update[1]).toEqual({ $push: { steps: { title: "New" } } });
    expect((await send("POST", `/api/tasks/${id}/steps`, { title: " " })).status).toBe(400);
    const stepId = new mongoose.Types.ObjectId().toString();
    expect((await send("DELETE", `/api/tasks/${id}/steps/${stepId}`)).status).toBe(200);
    expect(calls.update[1]).toEqual({ $pull: { steps: { _id: stepId } } });
  });

  it("keeps finished steps when the user writes their own", async () => {
    task = new Task({ userId, title: "T", estimatedMinutes: 5, stepsSource: "ai", steps: [{ title: "Done", completed: true }, { title: "Old" }] });
    task.save = vi.fn();
    const response = await send("PUT", `/api/tasks/${task._id}/steps`, { steps: [{ title: "Mine" }] });
    expect(response.status).toBe(200);
    expect(task.steps.map((step) => step.title)).toEqual(["Done", "Mine"]);
    expect(task.stepsSource).toBe("manual");
    expect(task.save).toHaveBeenCalled();
    expect(task.validateSync()).toBeUndefined();
  });
});
