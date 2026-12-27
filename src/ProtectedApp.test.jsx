import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedApp from "./ProtectedApp.jsx";

function jsonResponse(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

function renderProtectedApp() {
  return render(
    <MemoryRouter initialEntries={["/app"]}>
      <Routes>
        <Route path="/app" element={<ProtectedApp />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("Pinku authenticated route", () => {
  it("shows the tour on first login only while the server reports it incomplete", async () => {
    let tourCompleted = false;
    vi.stubGlobal("fetch", vi.fn((url, options = {}) => {
      if (url === "/api/auth/me") {
        return Promise.resolve(jsonResponse({ user: { id: "user-1", displayName: "Maya", featureTourCompleted: tourCompleted } }));
      }
      if (url === "/api/auth/feature-tour/complete" && options.method === "POST") {
        tourCompleted = true;
        return Promise.resolve(jsonResponse({ user: { id: "user-1", featureTourCompleted: true } }));
      }
      return Promise.resolve(jsonResponse(url.startsWith("/api/tasks") ? { tasks: [] }
        : url === "/api/rewards" ? { rewards: [] }
          : url === "/api/preferences" ? { dailyStartTimes: [], timezone: "UTC" }
            : url === "/api/daily-tasks" ? { dailyTasks: [] }
              : { notifications: [] }));
    }));

    const firstVisit = renderProtectedApp();
    const tour = await screen.findByRole("dialog", { name: "Work with Pinku" });
    fireEvent.click(within(tour).getByRole("button", { name: "Skip tour" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    firstVisit.unmount();

    renderProtectedApp();
    expect(await screen.findByText("Hi, Maya")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Loading your Pinku space…")).not.toBeInTheDocument());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
