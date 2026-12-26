import { act, fireEvent, render, screen, within } from "@testing-library/react";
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
    fireEvent.click(screen.getByRole("button", { name: /save task/i }));
    expect(screen.getByRole("button", { name: "Water the plant", exact: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Work with Pinku", exact: true }));
    expect(screen.getByRole("heading", { name: "Gather the watering supplies" })).toBeInTheDocument();
  });

  it("shows a task-list anchored login prompt and opens the add form when accepted", () => {
    render(<App showLoginTaskPrompt />);
    const navigation = screen.getByRole("navigation", { name: "Pinku sections" });
    const prompt = within(navigation).getByRole("dialog", { name: "Want to add a task?" });
    expect(prompt).toBeInTheDocument();

    fireEvent.click(within(prompt).getByRole("button", { name: "Add a task" }));
    expect(screen.getByRole("region", { name: "Task list" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/any task you want to remember/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Want to add a task?" })).not.toBeInTheDocument();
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
