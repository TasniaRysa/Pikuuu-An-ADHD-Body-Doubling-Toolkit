import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import LongGoalBreakdown from "./LongGoalBreakdown.jsx";

const task = { id: "t1", title: "Read 40 pages", fromLongGoal: true, completed: false, done: [], steps: ["Read 40 pages"] };
const press = (name) => act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
beforeEach(() => localStorage.clear());

it("previews steps and saves them only when accepted", async () => {
  const onSave = vi.fn(async () => true);
  render(<LongGoalBreakdown task={task} onPreview={async () => ["Open the book", "Read 10 pages"]} onSave={onSave} />);
  await press("Yes");
  await press("Break it down for me");
  expect(onSave).not.toHaveBeenCalled();
  await press("Use these steps");
  expect(onSave).toHaveBeenCalledWith(task, ["Open the book", "Read 10 pages"]);
});

it("stays away after No thanks, and never shows for other tasks", async () => {
  const first = render(<LongGoalBreakdown task={task} />);
  await press("No thanks");
  first.unmount();
  render(<><LongGoalBreakdown task={task} /><LongGoalBreakdown task={{ ...task, id: "t2", fromLongGoal: false }} /></>);
  expect(screen.queryByRole("group")).toBeNull();
});
