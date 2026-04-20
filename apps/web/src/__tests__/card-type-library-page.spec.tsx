import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { uiCopy } from "../lib/ui-copy";
import { CardTypeLibraryPage } from "../pages/card-type-library-page";

describe("CardTypeLibraryPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("creates a new region card without leaving the library page and shows success feedback", async () => {
    const api = {
      listCards: vi.fn().mockResolvedValue([
        {
          id: "glass-harbor-region",
          type: "region",
          title: "Glass Harbor",
          summary: "A mirrored port district.",
          tags: [],
          status: "draft",
          fields: {},
          references: [],
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        }
      ]),
      saveCard: vi.fn().mockResolvedValue(undefined),
      deleteCard: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/maps"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/maps"
            element={
              <CardTypeLibraryPage
                api={api as never}
                cardType="region"
                section="maps"
                title={uiCopy.cardLibrary.mapsTitle}
                createLabel={uiCopy.cardLibrary.mapsCreate}
                emptyCopy={uiCopy.cardLibrary.mapsEmpty}
              />
            }
          />
          <Route path="/worlds/:worldId/cards/:cardId" element={<p>Card Route</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Glass Harbor")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Glass Harbor" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/cards/glass-harbor-region"
    );

    fireEvent.click(screen.getByRole("button", { name: "\u65b0\u5efa\u5730\u533a\u5361\u7247" }));

    await waitFor(() =>
      expect(api.saveCard).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          type: "region",
          title: "\u672a\u547d\u540d\u5730\u533a"
        })
      )
    );

    expect(screen.queryByText("Card Route")).toBeNull();
    expect(
      await screen.findByText("\u5df2\u521b\u5efa\u300a\u672a\u547d\u540d\u5730\u533a\u300b\u3002")
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "\u672a\u547d\u540d\u5730\u533a" })).toBeTruthy();
  });

  it("deletes selected region cards from the library page and shows batch feedback", async () => {
    const api = {
      listCards: vi.fn().mockResolvedValue([
        {
          id: "glass-harbor-region",
          type: "region",
          title: "Glass Harbor",
          summary: "A mirrored port district.",
          tags: [],
          status: "draft",
          fields: {},
          references: [],
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        },
        {
          id: "red-grove-region",
          type: "region",
          title: "Red Grove",
          summary: "A redwood basin.",
          tags: [],
          status: "draft",
          fields: {},
          references: [],
          source: {
            kind: "user",
            created_at: "2026-04-06T00:00:00.000Z"
          }
        }
      ]),
      saveCard: vi.fn().mockResolvedValue(undefined),
      deleteCard: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/maps"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/maps"
            element={
              <CardTypeLibraryPage
                api={api as never}
                cardType="region"
                section="maps"
                title={uiCopy.cardLibrary.mapsTitle}
                createLabel={uiCopy.cardLibrary.mapsCreate}
                emptyCopy={uiCopy.cardLibrary.mapsEmpty}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("Glass Harbor")).toBeTruthy();
    expect(screen.getByText("Red Grove")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "\u5168\u9009" }));
    const deleteButton = screen.getByRole("button", { name: "\u5220\u9664\u6240\u9009" });

    expect(deleteButton.className).toContain("wb-button--compact");

    fireEvent.click(deleteButton);

    expect(await screen.findByText("\u786e\u8ba4\u5220\u9664 2 \u5f20\u5361\u7247\uff1f")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "\u786e\u8ba4\u5220\u9664" }));

    await waitFor(() => {
      expect(api.deleteCard).toHaveBeenNthCalledWith(1, "glass-harbor", "glass-harbor-region");
      expect(api.deleteCard).toHaveBeenNthCalledWith(2, "glass-harbor", "red-grove-region");
    });

    await waitFor(() => {
      expect(screen.queryByText("Glass Harbor")).toBeNull();
      expect(screen.queryByText("Red Grove")).toBeNull();
    });

    expect(screen.getByText("\u5df2\u5220\u9664 2 \u5f20\u5361\u7247\u3002")).toBeTruthy();
  });
});
