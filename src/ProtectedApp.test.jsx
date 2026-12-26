import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import ProtectedApp from "./ProtectedApp.jsx";

function RouteState() {
  const location = useLocation();
  return <output data-testid="route-state">{JSON.stringify(location.state)}</output>;
}

function jsonResponse(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

function renderProtectedApp(promptToAddTask) {
  return render(
    <MemoryRouter initialEntries={[{
      pathname: "/app",
      state: promptToAddTask ? { promptToAddTask: true } : null,
    }]}>
      <Routes>
        <Route path="/app" element={<><ProtectedApp /><RouteState /></>} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe("Pinku authenticated route", () => {
  it("consumes the login prompt state so it does not return after a refresh", async () => {
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(
      url === "/api/auth/me"
        ? jsonResponse({ user: { id: "user-1", displayName: "Maya" } })
        : url === "/api/tasks"
          ? jsonResponse({ tasks: [] })
          : url === "/api/rewards"
            ? jsonResponse({ rewards: [] })
            : url === "/api/preferences"
              ? jsonResponse({ dailyStartTimes: [], timezone: "UTC" })
            : jsonResponse({ notifications: [] }),
    )));

    const firstVisit = renderProtectedApp(true);
    expect(await screen.findByRole("dialog", { name: "Want to add a task?" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("route-state")).toHaveTextContent("null"));

    firstVisit.unmount();
    renderProtectedApp(false);
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Pinku sections" })).toBeInTheDocument());
    expect(screen.queryByRole("dialog", { name: "Want to add a task?" })).not.toBeInTheDocument();
  });
});
