import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

function jsonResponse(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

afterEach(() => vi.unstubAllGlobals());

describe("Pinku signed-in persistence", () => {
  it("sends task details without placeholder steps so the backend generates them", async () => {
    const fetchMock = vi.fn((url, options = {}) => {
      if (url === "/api/tasks" && options.method === "POST") {
        return Promise.resolve(jsonResponse({
          task: {
            _id: "task-new",
            title: "Water the plants",
            estimatedMinutes: 8,
            deadline: null,
            priority: "Normal",
            priorityStars: 3,
            completed: false,
            steps: [
              { _id: "step-new-1", title: "Fill the watering can", completed: false },
              { _id: "step-new-2", title: "Water one plant", completed: false },
              { _id: "step-new-3", title: "Put the can away", completed: false },
            ],
          },
        }));
      }
      if (url === "/api/tasks") return Promise.resolve(jsonResponse({ tasks: [] }));
      if (url === "/api/rewards") return Promise.resolve(jsonResponse({ rewards: [] }));
      if (url === "/api/notifications") return Promise.resolve(jsonResponse({ notifications: [] }));
      if (url === "/api/preferences") return Promise.resolve(jsonResponse({ dailyStartTimes: [], timezone: "UTC" }));
      throw new Error(`Unexpected request: ${options.method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1" }} onLogout={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: "Task list" }));
    fireEvent.click(screen.getByRole("button", { name: /add a task/i }));
    fireEvent.change(screen.getByPlaceholderText(/any task you want/i), { target: { value: "Water the plants" } });
    fireEvent.change(screen.getByLabelText("Time needed in minutes"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: /save task/i }));

    await screen.findByRole("button", { name: "Water the plants", exact: true });
    const createCall = fetchMock.mock.calls.find(([url, options]) => url === "/api/tasks" && options?.method === "POST");
    expect(createCall).toBeTruthy();
    expect(createCall[1].body).not.toContain('"steps"');
  });

  it("loads the signed-in user's tasks and saves completed steps through the API", async () => {
    const savedTask = {
      _id: "task-1",
      title: "Water the plants",
      estimatedMinutes: 8,
      deadline: null,
      priority: "Normal",
      completed: false,
      steps: [
        { _id: "step-1", title: "Fill the watering can", completed: false },
        { _id: "step-2", title: "Water one plant", completed: false },
      ],
    };
    const fetchMock = vi.fn((url, options = {}) => {
      if (url === "/api/tasks") return Promise.resolve(jsonResponse({ tasks: [savedTask] }));
      if (url === "/api/rewards") return Promise.resolve(jsonResponse({ rewards: [] }));
      if (url === "/api/notifications") return Promise.resolve(jsonResponse({ notifications: [] }));
      if (url === "/api/preferences") return Promise.resolve(jsonResponse({ dailyStartTimes: [], timezone: "UTC" }));
      if (url === "/api/tasks/task-1/steps/step-1/complete") {
        return Promise.resolve(jsonResponse({
          task: { ...savedTask, steps: [{ ...savedTask.steps[0], completed: true }, savedTask.steps[1]] },
          reward: { _id: "reward-1", type: "coin", amount: 1 },
        }));
      }
      throw new Error(`Unexpected request: ${options.method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1" }} onLogout={() => {}} />);

    expect(await screen.findByRole("heading", { name: "Fill the watering can" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done, next" }));
    expect(await screen.findByRole("heading", { name: "Water one plant" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/tasks/task-1/steps/step-1/complete",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
  });
});
