import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectHomePage } from "../pages/project-home-page";

describe("ProjectHomePage", () => {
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
      })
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
      screen.getByRole("link", { name: /rule/i }).getAttribute("href")
    ).toBe("/projects/skyfall/collections/type-rule");
  });
});
