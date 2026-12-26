import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import App from "./App.jsx";

const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

function addOwnTask(steps) {
  render(<App />);
  click("Task list");
  click(/add a task/i);
  fireEvent.change(screen.getByPlaceholderText(/any task you want/i), { target: { value: "Big job" } });
  expect(screen.getByText("We break your big tasks automatically, want to break them manually?")).toBeInTheDocument();
  click("Yes");
  fireEvent.change(screen.getByLabelText("Your own steps, one per line"), { target: { value: steps.join("\n") } });
  click(/save task/i);
}

const twelve = Array.from({ length: 12 }, (_, i) => `Step number ${i + 1}`);

describe("task and step management", () => {
  it("shows 3 steps until asked for all of them", () => {
    addOwnTask(twelve);
    expect(screen.getByText("Step number 3")).toBeInTheDocument();
    expect(screen.queryByText("Step number 4")).not.toBeInTheDocument();
    click("Show all steps (12)");
    expect(screen.getByText("Step number 12")).toBeInTheDocument();
    click("Show fewer steps");
    expect(screen.queryByText("Step number 12")).not.toBeInTheDocument();
  });

  it("adds, edits and deletes steps", () => {
    addOwnTask(["First", "Second"]);
    click("Add a step to Big job");
    fireEvent.change(screen.getByLabelText("New step"), { target: { value: "Third" } });
    click("Add");
    click("Edit step: Third");
    const input = screen.getByLabelText("Edit tiny step");
    fireEvent.change(input, { target: { value: "Third, smaller" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByText("Third, smaller")).toBeInTheDocument();
    click("Delete step: First");
    expect(screen.queryByText("First")).not.toBeInTheDocument();
  });

  it("replaces only unfinished steps with manual ones", async () => {
    addOwnTask(["First", "Second"]);
    click("Complete step: First");
    click("Break down Big job manually");
    fireEvent.change(screen.getByLabelText("Your own steps, one per line"), { target: { value: "Mine" } });
    click("Save my steps");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save my steps" })).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "First completed" })).toBeInTheDocument();
    expect(screen.getByText("Mine")).toBeInTheDocument();
    expect(screen.queryByText("Second")).not.toBeInTheDocument();
  });

  it("deletes a task only after confirmation", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    addOwnTask(["First"]);
    click("Delete task Big job");
    expect(screen.getByRole("button", { name: "Big job" })).toBeInTheDocument();
    confirm.mockReturnValue(true);
    click("Delete task Big job");
    expect(screen.queryByRole("button", { name: "Big job" })).not.toBeInTheDocument();
  });
});
