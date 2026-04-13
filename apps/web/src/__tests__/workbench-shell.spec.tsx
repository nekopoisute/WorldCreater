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

    expect(screen.getByRole("link", { name: "地图与地区" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/maps"
    );
    expect(screen.getByRole("link", { name: "时间线与事件" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/timeline"
    );
    expect(screen.getByRole("link", { name: "二十五维度" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/dimensions"
    );
    expect(screen.getByRole("link", { name: "势力与组织" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/factions"
    );
    expect(screen.getByRole("link", { name: "人物档案" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/characters"
    );
    expect(screen.getByRole("link", { name: "关系网" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/relationships"
    );
    expect(screen.getByRole("link", { name: "人物技能库" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/character-skills"
    );
    expect(screen.getByRole("link", { name: "AI技能库" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/ai-skills"
    );
    expect(screen.queryByRole("link", { name: "技能库" })).toBeNull();
  });
});
