import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ModulePage } from "../pages/module-page";

describe("ModulePage", () => {
  it("loads a page, saves edits, and applies AI suggestions", async () => {
    const api = {
      getModule: vi.fn().mockResolvedValue({
        id: "rule-storm-oath",
        type: "rule",
        title: "Storm Oath",
        summary: "",
        parent_id: null,
        tags: ["ritual"],
        references: [],
        constraints: [],
        status: "draft",
        content: "Silence during lightning.",
        updated_at: "2026-04-06T00:00:00.000Z",
        source: {
          kind: "user",
          created_at: "2026-04-06T00:00:00.000Z"
        }
      }),
      saveModule: vi.fn().mockResolvedValue(undefined),
      reviewProject: vi.fn().mockResolvedValue([]),
      completeModule: vi.fn().mockResolvedValue({
        fieldSuggestions: [
          {
            field: "summary",
            value: "A sacred silence law.",
            reason: "The page lacks a concise summary."
          }
        ],
        contentSuggestions: [],
        referenceSuggestions: [],
        derivedDrafts: []
      }),
      deriveModule: vi.fn().mockResolvedValue({
        fieldSuggestions: [],
        contentSuggestions: [],
        referenceSuggestions: [],
        derivedDrafts: [
          {
            type: "derived-faction",
            title: "Wardens of the Oath",
            summary: "A ceremonial enforcement body."
          }
        ]
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/projects/skyfall/pages/rule-storm-oath"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/projects/:projectId/pages/:moduleId"
            element={<ModulePage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByDisplayValue("Storm Oath")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "\u8865\u5168\u9875\u9762" }));
    fireEvent.click(await screen.findByRole("button", { name: "\u5e94\u7528\u5230\u6458\u8981" }));

    await waitFor(() =>
      expect((screen.getByLabelText("\u6458\u8981") as HTMLTextAreaElement).value).toBe(
        "A sacred silence law."
      )
    );

    fireEvent.click(
      screen.getByRole("button", { name: "\u521b\u5efa\u8349\u7a3f\uff1aWardens of the Oath" })
    );

    await waitFor(() =>
      expect(api.saveModule).toHaveBeenCalledWith(
        "skyfall",
        expect.objectContaining({
          title: "Wardens of the Oath",
          type: "derived-faction"
        })
      )
    );
  });
});
