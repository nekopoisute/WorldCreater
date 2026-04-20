import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AiSkillLibraryPage } from "../pages/ai-skill-library-page";

describe("AiSkillLibraryPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("supports create, edit, and delete flows for AI skills", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const api = {
      listAiSkills: vi.fn().mockResolvedValue([
        {
          id: "expand-card",
          kind: "ai-skill",
          title: "角色扩展",
          prompt: "扩展角色卡片。",
          output_format: "markdown",
          updated_at: "2026-04-07T00:00:00.000Z"
        }
      ]),
      saveAiSkill: vi.fn().mockResolvedValue({
        id: "expand-card",
        kind: "ai-skill",
        title: "角色扩展（更新）",
        prompt: "扩展角色卡片。",
        output_format: "markdown",
        updated_at: "2026-04-07T00:00:00.000Z"
      }),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/ai-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("角色扩展")).toBeTruthy();
    expect(screen.queryByRole("link", { name: "角色扩展" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "编辑" }));
    fireEvent.change(screen.getByLabelText("技能标题"), {
      target: { value: "角色扩展（更新）" }
    });
    fireEvent.click(screen.getByRole("button", { name: "保存修改" }));

    await waitFor(() =>
      expect(api.saveAiSkill).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          id: "expand-card",
          title: "角色扩展（更新）"
        })
      )
    );

    expect(await screen.findByText("角色扩展（更新）")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    await waitFor(() =>
      expect(api.deleteEntity).toHaveBeenCalledWith("glass-harbor", "ai-skill", "expand-card")
    );

    confirmSpy.mockRestore();
  });

  it("creates a new draft from the empty state with a non-empty prompt", async () => {
    const api = {
      listAiSkills: vi.fn().mockResolvedValue([]),
      saveAiSkill: vi.fn().mockResolvedValue({
        id: "ai-skill-123",
        kind: "ai-skill",
        title: "未命名 AI 技能",
        prompt: "请在这里描述技能要生成的内容、语气和输出要求。",
        output_format: "markdown",
        updated_at: "2026-04-07T00:00:00.000Z"
      }),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/ai-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    expect((await screen.findAllByText("还没有 AI 技能")).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "立即新建" }));
    fireEvent.click(screen.getByRole("button", { name: "保存技能" }));

    await waitFor(() =>
      expect(api.saveAiSkill).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          title: "未命名 AI 技能",
          prompt: "请在这里描述技能要生成的内容、语气和输出要求。",
          output_format: "markdown"
        })
      )
    );
  });

  it("reopens a newly created AI skill in edit mode even if the saved id matches the draft prefix", async () => {
    const createdSkill = {
      id: "ai-skill-123",
      kind: "ai-skill" as const,
      title: "未命名 AI 技能",
      prompt: "请在这里描述技能要生成的内容、语气和输出要求。",
      output_format: "markdown" as const,
      updated_at: "2026-04-07T00:00:00.000Z"
    };
    const api = {
      listAiSkills: vi.fn().mockResolvedValue([]),
      saveAiSkill: vi.fn().mockResolvedValue(createdSkill),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/ai-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "立即新建" }));
    fireEvent.click(screen.getByRole("button", { name: "保存技能" }));
    expect(await screen.findByText("未命名 AI 技能")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "编辑" }));

    expect(await screen.findByRole("heading", { name: "编辑 AI 技能" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "保存修改" })).toBeTruthy();
  });

  it("switches output format when editing", async () => {
    const api = {
      listAiSkills: vi.fn().mockResolvedValue([
        {
          id: "expand-card",
          kind: "ai-skill",
          title: "角色扩展",
          prompt: "扩展角色卡片。",
          output_format: "markdown",
          updated_at: "2026-04-07T00:00:00.000Z"
        }
      ]),
      saveAiSkill: vi.fn().mockResolvedValue({
        id: "expand-card",
        kind: "ai-skill",
        title: "角色扩展",
        prompt: "扩展角色卡片。",
        output_format: "json",
        updated_at: "2026-04-07T00:00:00.000Z"
      }),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/ai-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole("button", { name: "编辑" }));
    fireEvent.change(screen.getByLabelText("输出格式"), { target: { value: "json" } });
    fireEvent.click(screen.getByRole("button", { name: "保存修改" }));

    await waitFor(() =>
      expect(api.saveAiSkill).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          output_format: "json"
        })
      )
    );
  });

  it("ignores a stale initial load that resolves after a local save", async () => {
    let resolveList:
      | ((skills: Array<{
          id: string;
          kind: "ai-skill";
          title: string;
          prompt: string;
          output_format: "markdown" | "json";
          updated_at: string;
        }>) => void)
      | undefined;

    const api = {
      listAiSkills: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveList = resolve;
          })
      ),
      saveAiSkill: vi.fn().mockResolvedValue({
        id: "ai-skill-123",
        kind: "ai-skill",
        title: "未命名 AI 技能",
        prompt: "请在这里描述技能要生成的内容、语气和输出要求。",
        output_format: "markdown",
        updated_at: "2026-04-07T00:00:00.000Z"
      }),
      deleteEntity: vi.fn().mockResolvedValue(undefined)
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/ai-skills"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route path="/worlds/:worldId/ai-skills" element={<AiSkillLibraryPage api={api as never} />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: "立即新建" }));
    fireEvent.click(screen.getByRole("button", { name: "保存技能" }));
    expect(await screen.findByText("未命名 AI 技能")).toBeTruthy();

    resolveList?.([
      {
        id: "stale-skill",
        kind: "ai-skill",
        title: "旧技能",
        prompt: "旧提示词",
        output_format: "markdown",
        updated_at: "2026-04-05T00:00:00.000Z"
      }
    ]);

    await waitFor(() => {
      expect(screen.getByText("未命名 AI 技能")).toBeTruthy();
      expect(screen.queryByText("旧技能")).toBeNull();
    });
  });
});
