import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CharacterSkillLibraryPage } from "../pages/character-skill-library-page";

describe("CharacterSkillLibraryPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("supports create, edit, and delete flows for character skills", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const api = {
      listCharacterSkills: vi.fn().mockResolvedValue([
        {
          id: "arc-blade",
          kind: "character-skill",
          name: "弧光刃",
          category: "战斗",
          description: "点亮刀锋的电弧。",
          prerequisites: "基础剑术",
          source: "军械学院",
          restrictions: "",
          created_at: "2026-04-06T00:00:00.000Z"
        }
      ]),
      saveCharacterSkill: vi.fn().mockResolvedValue({
        id: "arc-blade",
        kind: "character-skill",
        name: "弧光刃·改",
        category: "战斗",
        description: "强化电弧。",
        prerequisites: "基础剑术",
        source: "军械学院",
        restrictions: "",
        created_at: "2026-04-06T00:00:00.000Z"
      }),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/character-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/character-skills"
            element={<CharacterSkillLibraryPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("弧光刃")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "弧光刃" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    fireEvent.change(screen.getByLabelText("技能名称"), { target: { value: "弧光刃·改" } });
    fireEvent.click(screen.getByRole("button", { name: "保存修改" }));

    await waitFor(() =>
      expect(api.saveCharacterSkill).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          id: "arc-blade",
          name: "弧光刃·改"
        })
      )
    );

    expect(await screen.findByText("弧光刃·改")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    await waitFor(() =>
      expect(api.deleteEntity).toHaveBeenCalledWith("glass-harbor", "character-skill", "arc-blade")
    );

    confirmSpy.mockRestore();
  });

  it("creates a new draft from the empty state", async () => {
    const api = {
      listCharacterSkills: vi.fn().mockResolvedValue([]),
      saveCharacterSkill: vi.fn().mockResolvedValue({
        id: "character-skill-123",
        kind: "character-skill",
        name: "未命名技能",
        category: "通用",
        description: "",
        prerequisites: "",
        source: "",
        restrictions: "",
        created_at: "2026-04-06T00:00:00.000Z"
      }),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/character-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/character-skills"
            element={<CharacterSkillLibraryPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect((await screen.findAllByText("还没有人物技能")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "立即新建" }));
    fireEvent.click(screen.getByRole("button", { name: "保存技能" }));

    await waitFor(() =>
      expect(api.saveCharacterSkill).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          name: "未命名技能",
          category: "通用"
        })
      )
    );
  });
});
