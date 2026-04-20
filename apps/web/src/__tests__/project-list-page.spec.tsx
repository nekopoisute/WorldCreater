import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { ProjectListPage } from "../pages/project-list-page";

describe("ProjectListPage", () => {
  it("renders projects and creates a new one", async () => {
    const api = {
      listProjects: vi.fn().mockResolvedValue([
        {
          id: "skyfall",
          title: "Skyfall",
          summary: "Storm-wrapped islands",
          updated_at: "2026-04-05T00:00:00.000Z"
        }
      ]),
      createProject: vi.fn().mockResolvedValue({
        id: "sunken-court",
        title: "Sunken Court",
        summary: "A drowned legal empire",
        updated_at: "2026-04-05T00:00:00.000Z"
      })
    };

    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <ProjectListPage api={api as never} />
      </MemoryRouter>
    );

    expect(await screen.findByText("Skyfall")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "\u6253\u5f00 Skyfall" }).getAttribute("href")
    ).toBe("/projects/skyfall");

    fireEvent.change(screen.getByLabelText("\u9879\u76ee\u6807\u9898"), {
      target: { value: "Sunken Court" }
    });
    fireEvent.change(screen.getByLabelText("\u6458\u8981"), {
      target: { value: "A drowned legal empire" }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u521b\u5efa\u9879\u76ee" }));

    await waitFor(() =>
      expect(api.createProject).toHaveBeenCalledWith({
        title: "Sunken Court",
        summary: "A drowned legal empire",
        default_language: "zh-CN"
      })
    );

    expect(
      (
        await screen.findByRole("link", { name: "\u6253\u5f00 Sunken Court" })
      ).getAttribute("href")
    ).toBe("/projects/sunken-court");
  });
});
