import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { GenerationRecordsPage } from "../pages/generation-records-page";

describe("GenerationRecordsPage", () => {
  it("renders saved suggestion drafts from generation history", async () => {
    const api = {
      listGenerations: vi.fn().mockResolvedValue([
        {
          id: "task-001",
          scope: "pack",
          target_id: "harbor-pack",
          skill_id: "three-act-outline",
          status: "completed",
          input_snapshot: {},
          suggestion_draft: {
            sections: [{ title: "Act I", content: "Arrival." }]
          }
        }
      ])
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/generations"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/generations"
            element={<GenerationRecordsPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Act I")).toBeTruthy();
    expect(screen.getByText("three-act-outline")).toBeTruthy();
  });
});
