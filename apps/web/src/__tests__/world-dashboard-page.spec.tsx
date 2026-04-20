import { render, screen } from "@testing-library/react";
import { fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { WorldDashboardPage } from "../pages/world-dashboard-page";

describe("WorldDashboardPage", () => {
  it("renders the world dashboard with dimension progress and featured cards", async () => {
    const api = {
      getWorldDashboard: vi.fn().mockResolvedValue({
        world: {
          id: "glass-harbor",
          title: "Glass Harbor",
          summary: "Tidebound intrigue"
        },
        dimension_groups: [
          {
            id: "foundations",
            label: "World Foundations",
            items: [
              {
                id: "myth",
                title: "Myth",
                progress: 40,
                linked_cards: 2,
                unresolved: 1
              }
            ]
          }
        ],
        featured_cards: [
          {
            id: "warden-lin",
            type: "character",
            title: "Lin",
            summary: "Investigator"
          }
        ],
        ready_packs: []
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId" element={<WorldDashboardPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "Glass Harbor" })).toBeTruthy();
    expect(screen.getByText("World Foundations")).toBeTruthy();
    expect(screen.getByText("Myth")).toBeTruthy();
    expect(screen.getByText("Lin")).toBeTruthy();
  });

  it("does not expose the legacy character card creation entry on an empty dashboard", async () => {
    const api = {
      getWorldDashboard: vi.fn().mockResolvedValue({
        world: {
          id: "glass-harbor",
          title: "Glass Harbor",
          summary: "Tidebound intrigue"
        },
        dimension_groups: [],
        featured_cards: [],
        ready_packs: []
      }),
      saveCard: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId" element={<WorldDashboardPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByRole("heading", { name: "Glass Harbor" });
    expect(screen.queryByRole("button", { name: "\u521b\u5efa\u89d2\u8272\u5361" })).toBeNull();
    expect(api.saveCard).not.toHaveBeenCalled();
  });
});
