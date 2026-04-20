import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { DimensionCatalogPage } from "../pages/dimension-catalog-page";

describe("DimensionCatalogPage", () => {
  it("shows corrected Chinese labels from the shared dimension catalog and layered progress badges", async () => {
    const api = {
      getWorld: vi.fn().mockResolvedValue({
        id: "glass-harbor",
        title: "Glass Harbor",
        summary: "Tidebound intrigue"
      }),
      listDimensions: vi.fn().mockResolvedValue([
        {
          dimension_id: "identity-friction",
          title: "身份摩擦",
          summary: "港口旧民与新移民彼此试探。",
          structure: {
            thesis: "身份标签决定通行权。",
            current_conclusion: "",
            preconditions: [],
            carriers: [],
            main_tensions: [],
            failure_effects: [],
            affects: [],
            depends_on: [],
            open_points: []
          },
          essay: {
            definition: "",
            operation: "",
            exceptions: "",
            typical_scenes: "",
            misreading: "",
            narrative_value: ""
          },
          evidence: [
            {
              id: "e1",
              group_id: "direct",
              entity_id: "dock-badge",
              entity_kind: "rule",
              note: ""
            },
            {
              id: "e2",
              group_id: "indirect",
              entity_id: "south-wharf",
              entity_kind: "region",
              note: ""
            }
          ],
          review: {
            status: "needs-review",
            progress: 76,
            issue_count: 1
          },
          llm_workspace: {
            structure_suggestions: [],
            essay_suggestions: [],
            evidence_suggestions: []
          },
          updated_at: "2026-04-09T00:00:00.000Z"
        }
      ])
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/dimensions"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/dimensions"
            element={<DimensionCatalogPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "二十五维度" })).toBeTruthy();
    expect(screen.getByText("世界基底")).toBeTruthy();
    expect(screen.getByText("秩序系统")).toBeTruthy();
    expect(screen.getByText("叙事引擎")).toBeTruthy();
    expect(screen.getByText("身份摩擦")).toBeTruthy();
    expect(screen.getByText("76%")).toBeTruthy();
    expect(screen.getByText("2 条证据")).toBeTruthy();
    expect(screen.getByText("1 个待处理点")).toBeTruthy();
    expect(screen.getByRole("link", { name: /身份摩擦/i }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/dimensions/identity-friction"
    );
    expect(
      screen
        .getAllByRole("link")
        .filter((node) => node.getAttribute("href")?.includes("/dimensions/"))
    ).toHaveLength(25);
  });
});
