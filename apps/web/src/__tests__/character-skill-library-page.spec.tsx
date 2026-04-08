import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CharacterSkillLibraryPage } from "../pages/character-skill-library-page";
import type { CharacterSkillRecord } from "../lib/api-client";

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

  it("reopens a newly created skill in edit mode even if the saved id matches the draft prefix", async () => {
    const createdSkill = {
      id: "character-skill-123",
      kind: "character-skill" as const,
      name: "未命名技能",
      category: "通用",
      description: "",
      prerequisites: "",
      source: "",
      restrictions: "",
      created_at: "2026-04-06T00:00:00.000Z"
    };
    const api = {
      listCharacterSkills: vi.fn().mockResolvedValue([]),
      saveCharacterSkill: vi.fn().mockResolvedValue(createdSkill),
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

    fireEvent.click(await screen.findByRole("button", { name: "立即新建" }));
    fireEvent.click(screen.getByRole("button", { name: "保存技能" }));
    expect(await screen.findByText("未命名技能")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "编辑" }));

    expect(await screen.findByRole("heading", { name: "编辑人物技能" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "保存修改" })).toBeTruthy();
  });

  it("ignores a stale initial load that resolves after a local save", async () => {
    let resolveList: ((skills: CharacterSkillRecord[]) => void) | undefined;
    const api = {
      listCharacterSkills: vi.fn().mockImplementation(
        () =>
          new Promise<CharacterSkillRecord[]>((resolve) => {
            resolveList = resolve;
          })
      ),
      saveCharacterSkill: vi.fn().mockResolvedValue({
        id: "character-skill-123",
        kind: "character-skill" as const,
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

    fireEvent.click(screen.getByRole("button", { name: "立即新建" }));
    fireEvent.click(screen.getByRole("button", { name: "保存技能" }));
    expect(await screen.findByText("未命名技能")).toBeTruthy();

    resolveList?.([
      {
        id: "stale-skill",
        kind: "character-skill",
        name: "旧技能",
        category: "旧分类",
        description: "",
        prerequisites: "",
        source: "",
        restrictions: "",
        created_at: "2026-04-05T00:00:00.000Z"
      }
    ]);

    await waitFor(() => {
      expect(screen.getByText("未命名技能")).toBeTruthy();
      expect(screen.queryByText("旧技能")).toBeNull();
    });
  });
});
