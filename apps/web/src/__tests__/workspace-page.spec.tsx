import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspacePage } from "../pages/workspace-page";

describe("WorkspacePage", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads modules, selects one, and saves edits", async () => {
    const api = {
      listModules: vi.fn().mockResolvedValue([
        {
          id: "rule-storm-oath",
          type: "rule",
          title: "Storm Oath",
          summary: "No ruler may speak during lightning.",
          parent_id: null,
          tags: ["ritual"],
          references: [],
          constraints: [],
          status: "draft",
          content: "Breaking the oath strands the fleet.",
          source: {
            kind: "user",
            created_at: "2026-04-05T00:00:00.000Z"
          }
        }
      ]),
      saveModule: vi.fn().mockResolvedValue(undefined)
    };

    render(<WorkspacePage api={api as never} projectId="skyfall" />);

    fireEvent.click(await screen.findByText("Storm Oath"));
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Greater Storm Oath" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Module" }));

    await waitFor(() =>
      expect(api.saveModule).toHaveBeenCalledWith(
        "skyfall",
        expect.objectContaining({
          id: "rule-storm-oath",
          title: "Greater Storm Oath"
        })
      )
    );
  });

  it("loads completion suggestions and applies them to the editor draft", async () => {
    const api = {
      listModules: vi.fn().mockResolvedValue([
        {
          id: "rule-storm-oath",
          type: "rule",
          title: "Storm Oath",
          summary: "",
          parent_id: null,
          tags: ["ritual"],
          references: [],
          constraints: [],
          status: "draft",
          content: "Breaking the oath strands the fleet.",
          source: {
            kind: "user",
            created_at: "2026-04-05T00:00:00.000Z"
          }
        }
      ]),
      saveModule: vi.fn().mockResolvedValue(undefined),
      reviewProject: vi.fn().mockResolvedValue([]),
      completeModule: vi.fn().mockResolvedValue({
        fieldSuggestions: [
          {
            field: "summary",
            value: "A silence law that preserves the authority of storms.",
            reason: "The module lacks a concise summary."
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
        derivedDrafts: []
      })
    };

    render(<WorkspacePage api={api as never} projectId="skyfall" />);

    fireEvent.click(await screen.findByRole("button", { name: "Complete Module" }));

    expect(
      await screen.findByText(/A silence law that preserves the authority of storms\./)
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Apply summary" }));

    await waitFor(() => {
      expect(
        (screen.getByLabelText("Summary") as HTMLTextAreaElement).value
      ).toBe("A silence law that preserves the authority of storms.");
    });
  });
});
