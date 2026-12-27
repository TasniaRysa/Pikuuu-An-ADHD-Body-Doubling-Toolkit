import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

function pickTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const set = (part, value) => fireEvent.change(screen.getByLabelText(`Daily start time ${part}`), { target: { value } });
  set("hour", String(hours % 12 || 12));
  set("minute", String(minutes).padStart(2, "0"));
  set("AM or PM", hours < 12 ? "AM" : "PM");
}

describe("Pinku navigation and work flow", () => {
  it("opens on Work with Pinku and navigates to task list and stats", () => {
    render(<App />);
    expect(screen.getByRole("navigation", { name: "Pinku sections" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Work with Pinku" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("img", { name: /Pinku, your body-doubling buddy/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    expect(screen.getByRole("region", { name: "Task list" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stats" }));
    expect(screen.getByRole("region", { name: "Stats" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Work with Pinku" }));
    expect(screen.getByRole("region", { name: "Work with Pinku" })).toBeInTheDocument();
  });

  it("lets a user add a task and focus its current step", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    fireEvent.click(screen.getByRole("button", { name: /add a task/i }));
    fireEvent.change(screen.getByPlaceholderText(/any task you want/i), { target: { value: "Water the plant" } });
    fireEvent.change(screen.getByLabelText("Time needed in minutes"), { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Break the steps automatically" }));
    expect(screen.getByRole("list", { name: "Preview of automatic task steps" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Water the plant", exact: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /save task/i }));
    expect(screen.getByRole("button", { name: "Water the plant", exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Work with Pinku", exact: true }));
    expect(screen.getByRole("heading", { name: "Gather the watering supplies" })).toBeInTheDocument();
  });

  it("saves a task without a breakdown using its title as the only step", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    fireEvent.click(screen.getByRole("button", { name: /add a task/i }));
    fireEvent.change(screen.getByPlaceholderText(/any task you want/i), { target: { value: "Brush" } });

    expect(screen.getByRole("button", { name: "Save task" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Save task" }));

    expect(screen.getByRole("button", { name: "Brush", exact: true })).toBeInTheDocument();
    expect(screen.getByText("Brush", { selector: ".step-edit" })).toBeInTheDocument();
    expect(screen.getByText("0/1 steps")).toBeInTheDocument();
  });

  it("guides a new signed-in user through the features and saves completion", async () => {
    const fetchMock = vi.fn((url) => Promise.resolve({
      ok: true,
      status: 200,
      json: async () => url.startsWith("/api/tasks")
        ? { tasks: [{
          _id: "tour-task",
          title: "A tour task",
          estimatedMinutes: 20,
          priority: "Normal",
          priorityStars: 3,
          steps: [{ _id: "tour-step", title: "Begin", completed: false }],
          completed: false,
        }] }
        : url === "/api/auth/feature-tour/complete"
          ? { user: { id: "user-1", featureTourCompleted: true } }
          : url === "/api/rewards"
            ? { rewards: [] }
            : url === "/api/preferences"
              ? { dailyStartTimes: [], timezone: "UTC" }
              : url === "/api/daily-tasks"
                ? { dailyTasks: [] }
                : { notifications: [] },
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1", featureTourCompleted: false }} />);

    const tour = await screen.findByRole("dialog", { name: "Work with Pinku" });
    expect(within(tour).getByText(/body-doubling space/i)).toBeInTheDocument();
    const stepTitles = [
      "Take Pinku with you",
      "Your task list",
      "Daily tasks",
      "Long-term goals",
      "Coins and diamonds",
    ];
    for (const title of stepTitles) {
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "OK" }));
      expect(await screen.findByRole("dialog", { name: title })).toBeInTheDocument();
    }
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "OK, got it" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/feature-tour/complete",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    ));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("lets a new signed-in user skip the tour and saves that choice", async () => {
    const fetchMock = vi.fn((url) => Promise.resolve({
      ok: true,
      status: 200,
      json: async () => url.startsWith("/api/tasks") ? { tasks: [] }
        : url === "/api/auth/feature-tour/complete" ? { user: { featureTourCompleted: true } }
          : url === "/api/rewards" ? { rewards: [] }
            : url === "/api/preferences" ? { dailyStartTimes: [], timezone: "UTC" }
              : url === "/api/daily-tasks" ? { dailyTasks: [] }
                : { notifications: [] },
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<App user={{ id: "user-1", featureTourCompleted: false }} />);
    const tour = await screen.findByRole("dialog", { name: "Work with Pinku" });

    fireEvent.click(within(tour).getByRole("button", { name: "Skip tour" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/feature-tour/complete",
      expect.objectContaining({ method: "POST", credentials: "include" }),
    ));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("uses five selectable priority stars and sorts by stars before deadlines", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Task list" }));

    const proposalTask = screen.getByRole("button", { name: "Work on the project proposal", exact: true });
    const tidyTask = screen.getByRole("button", { name: "Tidy my desk (just a little)", exact: true });
    expect(proposalTask.compareDocumentPosition(tidyTask) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Set Tidy my desk (just a little) priority to 3 stars" })).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getByRole("radio", { name: "Set Work on the project proposal priority to 1 star" }));
    expect(tidyTask.compareDocumentPosition(proposalTask) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Set Work on the project proposal priority to 1 star" })).toHaveAttribute("aria-checked", "true");
  });

  it("marks the current tiny step done from the focus screen", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /done, next/i }));
    expect(screen.getByRole("heading", { name: "Write one messy sentence" })).toBeInTheDocument();
    expect(screen.getByText(/earned a coin/i)).toBeInTheDocument();
  });

  it("keeps timer controls available in the work view", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /start my gentle timer/i }));
    expect(screen.getByRole("button", { name: /pause timer/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /pause timer/i }));
    expect(screen.getByRole("button", { name: /start my gentle timer/i })).toBeInTheDocument();
  });

  it("lets the user switch the focus task without starting the timer", async () => {
    render(<App />);
    await act(async () => {
      fireEvent.change(screen.getByRole("combobox", { name: "Choose a task to work on" }), { target: { value: "2" } });
    });

    expect(screen.getByRole("heading", { name: "Pick up one cup" })).toBeInTheDocument();
    expect(screen.getAllByText("15:00")).toHaveLength(2);
    expect(screen.getByRole("button", { name: /start my gentle timer/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pause timer/i })).not.toBeInTheDocument();
  });

  it("allows multiple daily reminder times without auto-starting the timer", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    pickTime("09:00");
    fireEvent.click(screen.getByRole("button", { name: /add time/i }));
    pickTime("18:00");
    fireEvent.click(screen.getByRole("button", { name: /add time/i }));

    expect(screen.getByText("9:00 AM")).toBeInTheDocument();
    expect(screen.getByText("6:00 PM")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Work with Pinku" }));
    expect(screen.getByRole("button", { name: /start my gentle timer/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pause timer/i })).not.toBeInTheDocument();
  });

  it("shows a scheduled reminder without starting the timer", async () => {
    const now = new Date(2025, 3, 12, 9, 0);
    const reminderSpy = vi.fn();
    class MockNotification {
      static permission = "granted";
      constructor(title, options) {
        reminderSpy(title, options);
      }
    }
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.stubGlobal("Notification", MockNotification);

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    const reminderTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(now);
    pickTime(reminderTime);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add time/i }));
      await Promise.resolve();
    });

    expect(screen.getByText("Pinku reminder")).toBeInTheDocument();
    const reminderToast = screen.getByText("Pinku reminder").parentElement;
    expect(reminderToast).toHaveTextContent("Your planned work time is here. Start whenever you’re ready.");
    expect(reminderToast).toHaveTextContent("Task: Work on the project proposal");
    expect(reminderToast).toHaveTextContent("Set by: priority");
    expect(reminderToast).toHaveTextContent("Needed: 25 min");
    expect(reminderSpy).toHaveBeenCalledWith(
      "Your planned work time is here",
      expect.objectContaining({
        body: expect.stringContaining("Task: Work on the project proposal"),
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Start with Pinku" }));
    expect(screen.getByRole("button", { name: /start my gentle timer/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /pause timer/i })).not.toBeInTheDocument();
  });
});

describe("body-doubling screen", () => {
  it("keeps Pinku's box with no tasks, and the top bar returns to it", async () => {
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Task list" }));
    for (const button of screen.getAllByRole("button", { name: /^Delete task/ })) {
      await act(async () => { fireEvent.click(button); });
    }
    fireEvent.click(screen.getByRole("button", { name: "Body doubling" }));
    expect(container.querySelector(".mascot-stage .pinku-face .pinku-eyelids")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Add a task" })).toBeInTheDocument();
  });
});
