import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { WorkbenchShell } from "../components/workbench-shell";

describe("WorkbenchShell navigation", () => {
  it("gives each left-nav section its own route", () => {
    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <WorkbenchShell title="Glass Harbor" worldId="glass-harbor" section="overview">
          <p>content</p>
        </WorkbenchShell>
      </MemoryRouter>
    );

    expect(
      screen.getByRole("link", { name: "\u5730\u56fe\u4e0e\u5730\u533a" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/maps");
    expect(
      screen
        .getByRole("link", { name: "\u65f6\u95f4\u7ebf\u4e0e\u4e8b\u4ef6" })
        .getAttribute("href")
    ).toBe("/worlds/glass-harbor/timeline");
    expect(
      screen.getByRole("link", { name: "\u4e8c\u5341\u4e94\u7ef4\u5ea6" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/dimensions");
    expect(
      screen.getByRole("link", { name: "\u52bf\u529b\u4e0e\u7ec4\u7ec7" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/factions");
    expect(
      screen.getByRole("link", { name: "\u4eba\u7269\u6863\u6848" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/characters");
    expect(
      screen.getByRole("link", { name: "\u5173\u7cfb\u7f51\u7edc" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/relationships");
    expect(
      screen.getByRole("link", { name: "\u4eba\u7269\u6280\u80fd\u5e93" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/character-skills");
    expect(
      screen.getByRole("link", { name: "AI \u6280\u80fd\u5e93" }).getAttribute("href")
    ).toBe("/worlds/glass-harbor/ai-skills");
    expect(screen.queryByRole("link", { name: "\u6280\u80fd\u5e93" })).toBeNull();
  });

  it("marks the left navigation as a packed stack so links do not stretch vertically", () => {
    render(
      <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
        <WorkbenchShell title="Glass Harbor" worldId="glass-harbor" section="dimensions">
          <p>content</p>
        </WorkbenchShell>
      </MemoryRouter>
    );

    const nav = screen.getAllByRole("navigation")[0];

    expect(nav.className).toContain("workbench-shell__nav--packed");
  });
});
