import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorldListPage } from "../pages/world-list-page";

describe("WorldListPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders worlds and creates a new one", async () => {
    const api = {
      listWorlds: vi.fn().mockResolvedValue([
        {
          id: "glass-harbor",
          title: "Glass Harbor",
          summary: "Tidebound intrigue",
          updated_at: "2026-04-05T00:00:00.000Z"
        }
      ]),
      createWorld: vi.fn().mockResolvedValue({
        id: "sunken-court",
        title: "Sunken Court",
        summary: "A drowned legal empire",
        updated_at: "2026-04-05T00:00:00.000Z"
      }),
      deleteWorld: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <WorldListPage api={api as never} />
      </MemoryRouter>
    );

    expect(await screen.findByText("Glass Harbor")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "\u6253\u5f00 Glass Harbor" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor");

    fireEvent.change(screen.getByLabelText("\u4e16\u754c\u6807\u9898"), {
      target: { value: "Sunken Court" }
    });
    fireEvent.change(screen.getByLabelText("\u6458\u8981"), {
      target: { value: "A drowned legal empire" }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u521b\u5efa\u4e16\u754c" }));

    await waitFor(() =>
      expect(api.createWorld).toHaveBeenCalledWith({
        title: "Sunken Court",
        summary: "A drowned legal empire",
        default_language: "zh-CN"
      })
    );

    expect(
      (await screen.findByRole("link", { name: "\u6253\u5f00 Sunken Court" })).getAttribute("href")
    ).toBe("/worlds/sunken-court");
  });

  it("deletes selected worlds from the list page and shows batch feedback", async () => {
    const api = {
      listWorlds: vi.fn().mockResolvedValue([
        {
          id: "glass-harbor",
          title: "Glass Harbor",
          summary: "Tidebound intrigue",
          updated_at: "2026-04-05T00:00:00.000Z"
        },
        {
          id: "red-grove",
          title: "Red Grove",
          summary: "A redwood basin.",
          updated_at: "2026-04-05T00:00:00.000Z"
        }
      ]),
      createWorld: vi.fn().mockResolvedValue({
        id: "unused",
        title: "Unused",
        summary: "",
        updated_at: "2026-04-05T00:00:00.000Z"
      }),
      deleteWorld: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <WorldListPage api={api as never} />
      </MemoryRouter>
    );

    expect(await screen.findByText("Glass Harbor")).toBeTruthy();
    expect(screen.getByText("Red Grove")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "\u5168\u9009" }));
    fireEvent.click(screen.getByRole("button", { name: "\u5220\u9664\u6240\u9009" }));

    expect(
      await screen.findByText("\u786e\u8ba4\u5220\u9664 2 \u4e2a\u4e16\u754c\uff1f")
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "\u786e\u8ba4\u5220\u9664" }));

    await waitFor(() => {
      expect(api.deleteWorld).toHaveBeenNthCalledWith(1, "glass-harbor");
      expect(api.deleteWorld).toHaveBeenNthCalledWith(2, "red-grove");
    });

    await waitFor(() => {
      expect(screen.queryByText("Glass Harbor")).toBeNull();
      expect(screen.queryByText("Red Grove")).toBeNull();
    });

    expect(screen.getByText("\u5df2\u5220\u9664 2 \u4e2a\u4e16\u754c\u3002")).toBeTruthy();
  });
});
