import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App.jsx";
import { PINKU_MESSAGES } from "./PinkuBar.jsx";

const bar = () => within(screen.getByRole("complementary", { name: "Pinku floating bar" }));
const press = (name) => act(async () => { fireEvent.click(bar().getByRole("button", { name })); });

describe("floating Pinku bar", () => {
  it("has 10 messages and finishes or skips steps", async () => {
    expect(PINKU_MESSAGES).toHaveLength(10);
    render(<App />);
    expect(bar().getByText("Read the brief once")).toBeInTheDocument();
    await press("Step done");
    expect(bar().getByText("Write one messy sentence")).toBeInTheDocument();
    expect(bar().getByRole("status")).toHaveTextContent(PINKU_MESSAGES[0]);
    await press("Skip step");
    expect(bar().getByText("All tiny steps done!")).toBeInTheDocument();
  });

  it("skips a task without completing it", async () => {
    render(<App />);
    await press("Skip task");
    expect(bar().getByText("Tidy my desk (just a little)")).toBeInTheDocument();
    expect(bar().getByText("15:00")).toBeInTheDocument();
  });

  it("moves to the next task and its time when the task is done", async () => {
    render(<App />);
    await press("Start bar timer");
    await press("Task done");
    expect(bar().getByText("Tidy my desk (just a little)")).toBeInTheDocument();
    expect(bar().getByText("15:00")).toBeInTheDocument();
    expect(bar().getByRole("button", { name: "Start bar timer" })).toBeInTheDocument();
  });

  it("runs the timer, cheers now and then, and pauses", async () => {
    vi.useFakeTimers();
    render(<App />);
    await press("Start bar timer");
    act(() => vi.advanceTimersByTime(1000));
    expect(bar().getByText("24:59")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3 * 60 * 1000));
    expect(bar().getByRole("status")).toBeInTheDocument();
    await press("Pause bar timer");
    expect(bar().getByRole("button", { name: "Start bar timer" })).toBeInTheDocument();
  });

  it("moves into an always-on-top window and comes back when it closes", async () => {
    const frame = document.body.appendChild(document.createElement("iframe")); // a second document with its own window
    const doc = frame.contentDocument;
    const listeners = {};
    const pip = { document: doc, addEventListener: (type, run) => { listeners[type] = run; }, close: vi.fn() };
    vi.stubGlobal("documentPictureInPicture", { requestWindow: async () => pip });
    render(<App />);
    await press("Float over other apps");
    expect(screen.queryByRole("complementary", { name: "Pinku floating bar" })).not.toBeInTheDocument();
    await act(async () => { fireEvent.click(doc.querySelector('[aria-label="Step done"]')); });
    expect(doc.body.textContent).toContain("Write one messy sentence");
    act(() => listeners.pagehide());
    expect(bar().getByText("Write one messy sentence")).toBeInTheDocument();
  frame.remove();
  });
});

describe("words and rewards across both windows", () => {
  it("says something in the main window for its own buttons", async () => {
    const { container } = render(<App />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Done, next" })); });
    expect(container.querySelector(".main-affirmation")).toHaveTextContent(PINKU_MESSAGES[0]);
  });

  it("pops the coin in the floating window for 1.5s", async () => {
    vi.useFakeTimers();
    const frame = document.body.appendChild(document.createElement("iframe"));
    const doc = frame.contentDocument;
    const pip = { document: doc, addEventListener: () => {}, close: vi.fn() };
    vi.stubGlobal("documentPictureInPicture", { requestWindow: async () => pip });
    const { container, unmount } = render(<App />);
    await press("Float over other apps");
    await act(async () => { fireEvent.click(doc.querySelector('[aria-label="Step done"]')); });
    expect(doc.querySelector(".bar-reward-pop")).not.toBeNull();
    expect(container.querySelector(".main-affirmation")).toHaveTextContent(PINKU_MESSAGES[0]);
    act(() => vi.advanceTimersByTime(1500));
    expect(doc.querySelector(".bar-reward-pop")).toBeNull();
    unmount();
    frame.remove();
    vi.useRealTimers();
  });
});

describe("finishing a task in the floating window", () => {
  it("shows the diamond, asks to go back, and stays up after the last task", async () => {
    vi.useFakeTimers();
    const frame = document.body.appendChild(document.createElement("iframe"));
    const doc = frame.contentDocument;
    const pip = { document: doc, addEventListener: () => {}, close: vi.fn() };
    vi.stubGlobal("documentPictureInPicture", { requestWindow: async () => pip });
    const focus = vi.spyOn(window, "focus").mockImplementation(() => {});
    window.pinkuAppOpen = false; // the app window is minimised
    const { unmount } = render(<App />);
    await press("Float over other apps");
    const click = (label) => act(async () => {
      const button = doc.querySelector(`[aria-label="${label}"]`)
        ?? [...doc.querySelectorAll("button")].find((item) => item.textContent === label);
      fireEvent.click(button);
    });

    await click("Task done");
    expect(doc.querySelector(".bar-reward-pop")).not.toBeNull();
    act(() => vi.advanceTimersByTime(1500));
    expect(doc.body.textContent).toContain("Go back to the app?");
    await click("Not now");

    await click("Task done"); // the last open task
    expect(pip.close).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    await click("Yes");
    expect(focus).toHaveBeenCalled();
    expect(pip.close).toHaveBeenCalled();

    delete window.pinkuAppOpen;
    focus.mockRestore();
    unmount();
    frame.remove();
    vi.useRealTimers();
  });
});
