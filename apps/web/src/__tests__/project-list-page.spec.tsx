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
      screen.getByRole("link", { name: "Open Skyfall" }).getAttribute("href")
    ).toBe("/projects/skyfall");

    fireEvent.change(screen.getByLabelText("Project Title"), {
      target: { value: "Sunken Court" }
    });
    fireEvent.change(screen.getByLabelText("Summary"), {
      target: { value: "A drowned legal empire" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Project" }));

    await waitFor(() =>
      expect(api.createProject).toHaveBeenCalledWith({
        title: "Sunken Court",
        summary: "A drowned legal empire",
        default_language: "zh-CN"
      })
    );

    expect(
      (
        await screen.findByRole("link", { name: "Open Sunken Court" })
      ).getAttribute("href")
    ).toBe("/projects/sunken-court");
  });
});
