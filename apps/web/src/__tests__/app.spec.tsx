import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../app";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

function mockWorkbenchFetches() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.endsWith("/api/worlds/glass-harbor")) {
        return new Response(
          JSON.stringify({
            id: "glass-harbor",
            title: "Glass Harbor",
            summary: "Tidebound intrigue"
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json"
            }
          }
        );
      }

      if (url.endsWith("/api/worlds/glass-harbor/cards")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        });
      }

      if (url.endsWith("/api/worlds/glass-harbor/maps")) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        });
      }

      throw new Error(`Unexpected fetch: ${url}`);
    })
  );
}

describe("App route copy", () => {
  it.each([
    ["/worlds/glass-harbor/maps", "地图绘制"],
    ["/worlds/glass-harbor/timeline", "时间线与事件"],
    ["/worlds/glass-harbor/factions", "势力与组织"],
    ["/worlds/glass-harbor/relationships", "关系网"],
    ["/worlds/glass-harbor/items", "物品道具库"],
    ["/worlds/glass-harbor/flora", "生物百科"]
  ])("renders expected headings for %s", async (route, heading) => {
    mockWorkbenchFetches();
    window.history.pushState({}, "", route);

    render(<App />);

    expect(await screen.findByRole("heading", { name: heading })).toBeTruthy();
  });

  it.each([
    ["/worlds/glass-harbor/skills", "Pack Skills"],
    ["/worlds/glass-harbor/character-skills/arc-blade", "arc-blade"],
    ["/worlds/glass-harbor/ai-skills/forge", "forge"]
  ])("does not render removed route %s", (route, heading) => {
    mockWorkbenchFetches();
    window.history.pushState({}, "", route);

    render(<App />);

    expect(screen.queryByRole("heading", { name: heading })).toBeNull();
    expect(document.body.innerHTML).toBe("<div></div>");
  });

  it("renders the empty state on the maps page", async () => {
    mockWorkbenchFetches();
    window.history.pushState({}, "", "/worlds/glass-harbor/maps");

    render(<App />);

    expect(await screen.findByText("还没有地图。先在上面创建第一张可编辑地图。")).toBeTruthy();
  });
});
