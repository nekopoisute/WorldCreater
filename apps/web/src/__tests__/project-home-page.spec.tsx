import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectHomePage } from "../pages/project-home-page";

describe("ProjectHomePage", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders recent pages and collection cards from the home payload", async () => {
    const api = {
      getProjectHome: vi.fn().mockResolvedValue({
        project: {
          id: "skyfall",
          title: "Skyfall",
          summary: "Storm-wrapped islands"
        },
        recent_modules: [
          {
            id: "rule-storm-oath",
            type: "rule",
            title: "Storm Oath",
            summary: "Silence during lightning.",
            parent_id: null,
            tags: [],
            references: [],
            constraints: [],
            status: "draft",
            content: "",
            source: {
              kind: "user",
              created_at: "2026-04-06T00:00:00.000Z"
            }
          }
        ],
        pinned_modules: [],
        collections: [
          {
            id: "type-rule",
            label: "rule",
            count: 1
          }
        ],
        issues: []
      }),
      saveModule: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/projects/skyfall"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/projects/:projectId"
            element={<ProjectHomePage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Skyfall")).toBeTruthy();
    expect(screen.getByText("Storm Oath")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /\u89c4\u5219/ }).getAttribute("href")
    ).toBe("/projects/skyfall/collections/type-rule");
  });

  it("creates a starter page from an empty project home", async () => {
    const api = {
      getProjectHome: vi.fn().mockResolvedValue({
        project: {
          id: "skyfall",
          title: "Skyfall",
          summary: "Storm-wrapped islands"
        },
        recent_modules: [],
        pinned_modules: [],
        collections: [],
        issues: []
      }),
      saveModule: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/projects/skyfall"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/projects/:projectId"
            element={<ProjectHomePage api={api as never} />}
          />
          <Route path="/projects/:projectId/pages/:moduleId" element={<p>Editor Route</p>} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "\u521b\u5efa\u9996\u9875" }));

    await waitFor(() =>
      expect(api.saveModule).toHaveBeenCalledWith(
        "skyfall",
        expect.objectContaining({
          title: "\u672a\u547d\u540d\u9875\u9762",
          type: "rule"
        })
      )
    );

    expect(await screen.findByText("Editor Route")).toBeTruthy();
  });

  it("does not expose the legacy character creation entry on the project home", async () => {
    const api = {
      getProjectHome: vi.fn().mockResolvedValue({
        project: {
          id: "skyfall",
          title: "Skyfall",
          summary: "Storm-wrapped islands"
        },
        recent_modules: [],
        pinned_modules: [],
        collections: [],
        issues: []
      }),
      saveModule: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/projects/skyfall"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/projects/:projectId"
            element={<ProjectHomePage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText("Skyfall");
    expect(screen.queryByRole("button", { name: "\u521b\u5efa\u89d2\u8272\u6863\u6848" })).toBeNull();
    expect(api.saveModule).not.toHaveBeenCalledWith(
      "skyfall",
      expect.objectContaining({
        type: "character"
      })
    );
  });
});
