import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

function jsonResponse(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

afterEach(() => vi.unstubAllGlobals());

describe("Pinku signed-in persistence", () => {
  it("saves a task without a breakdown using its title as the only step", async () => {
    const fetchMock = vi.fn((url, options = {}) => {
      if (url === "/api/tasks" && options.method === "POST") {
        return Promise.resolve(jsonResponse({ task: {
          _id: "task-brush",
          title: "Brush",
          estimatedMinutes: 5,
          deadline: null,
          priority: "Normal",
          priorityStars: 3,
          completed: false,
          steps: [{ _id: "step-brush", title: "Brush", completed: false }],
        } }));
      }
      if (url.startsWith("/api/tasks")) return Promise.resolve(jsonResponse({ tasks: [] }));
      if (url === "/api/daily-tasks") return Promise.resolve(jsonResponse({ dailyTasks: [] }));
      if (url === "/api/rewards") return Promise.resolve(jsonResponse({ rewards: [] }));
      if (url === "/api/notifications") return Promise.resolve(jsonResponse({ notifications: [] }));
      if (url === "/api/preferences") return Promise.resolve(jsonResponse({ dailyStartTimes: [], timezone: "UTC" }));
      throw new Error(`Unexpected request: ${options.method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1", featureTourCompleted: true }} onLogout={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: "Task list" }));
    fireEvent.click(screen.getByRole("button", { name: /add a task/i }));
    fireEvent.change(screen.getByPlaceholderText(/any task you want/i), { target: { value: "Brush" } });
    fireEvent.click(screen.getByRole("button", { name: "Save task" }));

    expect(await screen.findByRole("button", { name: "Brush", exact: true })).toBeInTheDocument();
    expect(screen.getByText("Brush", { selector: ".step-edit" })).toBeInTheDocument();
    const createCall = fetchMock.mock.calls.find(([url, options]) => url === "/api/tasks" && options?.method === "POST");
    expect(JSON.parse(createCall[1].body).steps).toEqual([{ title: "Brush" }]);
    expect(fetchMock.mock.calls.some(([url]) => url === "/api/tasks/preview-steps")).toBe(false);
  });

  it("previews automatically generated steps and waits for explicit save", async () => {
    let resolveSave;
    const savingResponse = new Promise((resolve) => { resolveSave = resolve; });
    const fetchMock = vi.fn((url, options = {}) => {
      if (url === "/api/tasks/preview-steps" && options.method === "POST") {
        return Promise.resolve(jsonResponse({ steps: [{ title: "Open a blank page" }] }));
      }
      if (url === "/api/tasks" && options.method === "POST") return savingResponse;
      if (url.startsWith("/api/tasks")) return Promise.resolve(jsonResponse({ tasks: [] }));
      if (url === "/api/daily-tasks") return Promise.resolve(jsonResponse({ dailyTasks: [] }));
      if (url === "/api/rewards") return Promise.resolve(jsonResponse({ rewards: [] }));
      if (url === "/api/notifications") return Promise.resolve(jsonResponse({ notifications: [] }));
      if (url === "/api/preferences") return Promise.resolve(jsonResponse({ dailyStartTimes: [], timezone: "UTC" }));
      throw new Error(`Unexpected request: ${options.method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1", featureTourCompleted: true }} onLogout={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: "Task list" }));
    fireEvent.click(screen.getByRole("button", { name: /add a task/i }));
    fireEvent.change(screen.getByPlaceholderText(/any task you want/i), { target: { value: "Write a note" } });
    expect(screen.getByRole("button", { name: "Save task" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Break the steps automatically" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Break the steps manually" }));
    expect(screen.getByRole("button", { name: "Break the steps manually" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Your own steps, one per line")).toBeRequired();
    fireEvent.click(screen.getByRole("button", { name: "Break the steps automatically" }));
    expect(screen.queryByLabelText("Your own steps, one per line")).not.toBeInTheDocument();
    expect(await screen.findByRole("list", { name: "Preview of automatic task steps" })).toHaveTextContent("Open a blank page");
    expect(fetchMock).toHaveBeenCalledWith("/api/tasks/preview-steps", expect.objectContaining({ method: "POST" }));
    expect(fetchMock.mock.calls.some(([url, options]) => url === "/api/tasks" && options?.method === "POST")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Save task" }));
    expect(screen.getByText("Saving your task…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Saving task…" })).toBeDisabled();

    await act(async () => resolveSave(jsonResponse({ task: {
      _id: "task-saved",
      title: "Write a note",
      estimatedMinutes: 20,
      deadline: null,
      priority: "Normal",
      priorityStars: 3,
      completed: false,
      steps: [{ _id: "step-saved", title: "Open a blank page", completed: false }],
    } })));

    expect(await screen.findByRole("button", { name: "Write a note", exact: true })).toBeInTheDocument();
    expect(screen.queryByText("Saving your task…")).not.toBeInTheDocument();
  });

  it("saves the reviewed automatic steps without requesting generation a second time", async () => {
    const fetchMock = vi.fn((url, options = {}) => {
      if (url === "/api/tasks/preview-steps" && options.method === "POST") {
        return Promise.resolve(jsonResponse({ steps: [
          { title: "Fill the watering can" },
          { title: "Water one plant" },
          { title: "Put the can away" },
        ] }));
      }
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
      if (url.startsWith("/api/tasks")) return Promise.resolve(jsonResponse({ tasks: [] }));
      if (url === "/api/daily-tasks") return Promise.resolve(jsonResponse({ dailyTasks: [] }));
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
    fireEvent.click(screen.getByRole("button", { name: "Break the steps automatically" }));
    await screen.findByRole("list", { name: "Preview of automatic task steps" });
    fireEvent.click(screen.getByRole("button", { name: /save task/i }));

    await screen.findByRole("button", { name: "Water the plants", exact: true });
    const createCall = fetchMock.mock.calls.find(([url, options]) => url === "/api/tasks" && options?.method === "POST");
    expect(createCall).toBeTruthy();
    expect(JSON.parse(createCall[1].body)).toMatchObject({
      steps: [{ title: "Fill the watering can" }, { title: "Water one plant" }, { title: "Put the can away" }],
      stepsSource: "ai",
    });
    expect(fetchMock.mock.calls.filter(([url]) => url === "/api/tasks/preview-steps")).toHaveLength(1);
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
      if (url === "/api/tasks/task-1/steps/step-1/complete") {
        return Promise.resolve(jsonResponse({
          task: { ...savedTask, steps: [{ ...savedTask.steps[0], completed: true }, savedTask.steps[1]] },
          reward: { _id: "reward-1", type: "coin", amount: 1 },
        }));
      }
      if (url.startsWith("/api/tasks")) return Promise.resolve(jsonResponse({ tasks: [savedTask] }));
      if (url === "/api/daily-tasks") return Promise.resolve(jsonResponse({ dailyTasks: [] }));
      if (url === "/api/rewards") return Promise.resolve(jsonResponse({ rewards: [] }));
      if (url === "/api/notifications") return Promise.resolve(jsonResponse({ notifications: [] }));
      if (url === "/api/preferences") return Promise.resolve(jsonResponse({ dailyStartTimes: [], timezone: "UTC" }));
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

  it("adds several saved daily tasks and removes a definition without deleting its today's task", async () => {
    const definitions = [
      { _id: "daily-1", title: "3 meals" },
      { _id: "daily-2", title: "Brushing" },
      { _id: "daily-3", title: "Shower" },
    ];
    const fetchMock = vi.fn((url, options = {}) => {
      if (url.startsWith("/api/tasks")) {
        const tasks = options.method === "POST" ? [] : definitions.map((item, index) => ({
          _id: `task-${index + 1}`,
          title: item.title,
          estimatedMinutes: 20,
          deadline: null,
          priority: "Normal",
          completed: false,
          steps: [],
        }));
        return Promise.resolve(jsonResponse({ tasks }));
      }
      if (url === "/api/daily-tasks" && options.method === "POST") {
        return Promise.resolve(jsonResponse({ dailyTasks: definitions }));
      }
      if (url === "/api/daily-tasks" && options.method === "GET") {
        return Promise.resolve(jsonResponse({ dailyTasks: [] }));
      }
      if (url === "/api/daily-tasks/daily-1" && options.method === "DELETE") {
        return Promise.resolve({ status: 204 });
      }
      if (url === "/api/rewards") return Promise.resolve(jsonResponse({ rewards: [] }));
      if (url === "/api/notifications") return Promise.resolve(jsonResponse({ notifications: [] }));
      if (url === "/api/preferences") return Promise.resolve(jsonResponse({ dailyStartTimes: [], timezone: "UTC" }));
      throw new Error(`Unexpected request: ${options.method} ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1" }} onLogout={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: "Daily tasks" }));
    fireEvent.change(screen.getByLabelText(/what should be on your list every day/i), {
      target: { value: "3 meals\nBrushing\nShower" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add daily tasks" }));

    expect(await screen.findByText("Shower")).toBeInTheDocument();
    const createCall = fetchMock.mock.calls.find(([url, options]) => url === "/api/daily-tasks" && options?.method === "POST");
    expect(JSON.parse(createCall[1].body)).toEqual({ titles: ["3 meals", "Brushing", "Shower"] });

    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    expect(await screen.findByRole("button", { name: "3 meals", exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Daily tasks" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove daily task 3 meals" }));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/daily-tasks/daily-1",
      expect.objectContaining({ method: "DELETE", credentials: "include" }),
    );
    expect(await screen.findByText("Daily task removed. It won't be added again.")).toBeInTheDocument();
  });
});
