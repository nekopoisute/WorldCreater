import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkspacePage } from "../pages/workspace-page";

describe("WorkspacePage", () => {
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
});
