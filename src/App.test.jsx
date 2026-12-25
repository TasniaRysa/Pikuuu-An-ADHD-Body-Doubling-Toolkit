import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App.jsx";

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
    expect(screen.getByText("Open the thing you need")).toBeInTheDocument();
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
});
