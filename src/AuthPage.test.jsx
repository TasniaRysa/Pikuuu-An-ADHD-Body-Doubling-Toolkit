import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AuthPage from "./AuthPage.jsx";

function WelcomePage() {
  const location = useLocation();
  return <>
    <h1>Welcome to your Pinku space</h1>
    <p data-testid="task-prompt-navigation-state">{String(location.state?.promptToAddTask === true)}</p>
  </>;
}

function renderAuthPage() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<AuthPage />} />
        <Route path="/app" element={<WelcomePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function jsonResponse(status, payload) {
  return { status, ok: status >= 200 && status < 300, json: async () => payload };
}

afterEach(() => vi.unstubAllGlobals());

describe("Pinku landing page authentication", () => {
  it("offers signup and login and routes to the app after account creation", async () => {
    const fetchMock = vi.fn((url) => Promise.resolve(
      url === "/api/auth/me"
        ? jsonResponse(401, { error: "Please sign in." })
        : jsonResponse(201, { user: { id: "user-1", displayName: "Maya" } }),
    ));
    vi.stubGlobal("fetch", fetchMock);
    renderAuthPage();

    expect(await screen.findByLabelText("Your name")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Create my account" })).toBeEnabled());
    fireEvent.click(screen.getByRole("tab", { name: "Log in" }));
    expect(screen.queryByLabelText("Your name")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Sign up" }));
    fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Maya" } });
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "maya@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "safe-passphrase-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Create my account" }));

    expect(await screen.findByRole("heading", { name: "Welcome to your Pinku space" })).toBeInTheDocument();
    expect(screen.getByTestId("task-prompt-navigation-state")).toHaveTextContent("false");
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/signup", expect.objectContaining({ method: "POST" }));
  });

  it("signs in without showing a recurring task prompt", async () => {
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(
      url === "/api/auth/me"
        ? jsonResponse(401, { error: "Please sign in." })
        : jsonResponse(200, { user: { id: "user-1", displayName: "Maya" } }),
    )));
    renderAuthPage();
    fireEvent.click(await screen.findByRole("tab", { name: "Log in" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Log in gently" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "maya@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "safe-passphrase-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in gently" }));

    expect(await screen.findByTestId("task-prompt-navigation-state")).toHaveTextContent("false");
  });

  it("shows authentication errors without routing away from the form", async () => {
    vi.stubGlobal("fetch", vi.fn((url) => Promise.resolve(
      url === "/api/auth/me"
        ? jsonResponse(401, { error: "Please sign in." })
        : jsonResponse(401, { error: "Email or password is incorrect." }),
    )));
    renderAuthPage();
    fireEvent.click(await screen.findByRole("tab", { name: "Log in" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Log in gently" })).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Email address"), { target: { value: "maya@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "incorrect-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Log in gently" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Welcome to your Pinku space" })).not.toBeInTheDocument());
  });
});
