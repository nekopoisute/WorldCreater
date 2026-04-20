import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CardPage } from "../pages/card-page";

function createRegionCard() {
  return {
    id: "glass-harbor",
    type: "region",
    title: "Glass Harbor",
    summary: "",
    tags: [],
    status: "draft" as const,
    fields: {
      basics: { name: "Glass Harbor" },
      story_role: { function: "protagonist" }
    },
    references: [],
    source: {
      kind: "user",
      created_at: "2026-04-06T00:00:00.000Z"
    }
  };
}

describe("CardPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads a non-character card, applies a suggestion draft, and saves explicit adoption", async () => {
    const api = {
      getCard: vi.fn().mockResolvedValue(createRegionCard()),
      listCards: vi.fn().mockResolvedValue([]),
      saveCard: vi.fn().mockResolvedValue(undefined),
      runSkill: vi.fn().mockResolvedValue({
        suggestion_draft: {
          sections: [{ key: "summary", content: "A loyal harbor investigator." }]
        }
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/cards/glass-harbor"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/cards/:cardId" element={<CardPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByLabelText("Name")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /运行技能|Run Skill/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Adopt Summary" }));

    await waitFor(() =>
      expect(api.saveCard).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          summary: "A loyal harbor investigator."
        })
      )
    );
  });

  it("saves a region card in place and shows inline save feedback", async () => {
    const api = {
      getCard: vi.fn().mockResolvedValue(createRegionCard()),
      listCards: vi.fn().mockResolvedValue([]),
      saveCard: vi.fn().mockResolvedValue(undefined),
      runSkill: vi.fn().mockResolvedValue({
        suggestion_draft: {
          sections: []
        }
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/cards/glass-harbor"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/cards/:cardId" element={<CardPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByLabelText("Name")).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/简介/), {
      target: { value: "A harbor ruled by mirrored tides." }
    });
    fireEvent.click(screen.getByRole("button", { name: /保存卡片/ }));

    await waitFor(() =>
      expect(api.saveCard).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          summary: "A harbor ruled by mirrored tides."
        })
      )
    );

    expect(await screen.findByText(/已保存/)).toBeTruthy();
  });

  it("shows a return-to-list action for region cards", async () => {
    const api = {
      getCard: vi.fn().mockResolvedValue(createRegionCard()),
      listCards: vi.fn().mockResolvedValue([]),
      saveCard: vi.fn().mockResolvedValue(undefined),
      runSkill: vi.fn().mockResolvedValue({
        suggestion_draft: {
          sections: []
        }
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/cards/glass-harbor"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/cards/:cardId" element={<CardPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    const returnLink = await screen.findByRole("link", { name: /返回列表/ });

    expect(returnLink.getAttribute("href")).toBe("/worlds/glass-harbor/maps");
  });

  it("prefers an explicit returnTo query when opened from the map workspace", async () => {
    const api = {
      getCard: vi.fn().mockResolvedValue({
        ...createRegionCard(),
        type: "settlement"
      }),
      listCards: vi.fn().mockResolvedValue([]),
      saveCard: vi.fn().mockResolvedValue(undefined),
      runSkill: vi.fn().mockResolvedValue({
        suggestion_draft: {
          sections: []
        }
      })
    };

    render(
      <MemoryRouter
        initialEntries={[
          "/worlds/glass-harbor/cards/glass-harbor?returnTo=%2Fworlds%2Fglass-harbor%2Fmaps%2Fmap-1%2Fworkspace"
        ]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/cards/:cardId" element={<CardPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    const returnLink = await screen.findByRole("link", { name: /返回列表/ });

    expect(returnLink.getAttribute("href")).toBe("/worlds/glass-harbor/maps/map-1/workspace");
  });
});
