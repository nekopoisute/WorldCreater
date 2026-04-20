import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DimensionPage } from "../pages/dimension-page";

function buildApi(overrides: Record<string, unknown> = {}) {
  return {
    getWorld: vi.fn().mockResolvedValue({
      id: "glass-harbor",
      title: "Glass Harbor",
      summary: "Tidebound intrigue"
    }),
    listDimensions: vi.fn().mockResolvedValue([]),
    listEntities: vi.fn().mockResolvedValue([]),
    saveDimension: vi.fn(),
    suggestDimensionSection: vi.fn().mockResolvedValue({
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: []
    }),
    ...overrides
  };
}

function renderDimensionPage(api: Record<string, unknown>) {
  return render(
    <MemoryRouter
      initialEntries={["/worlds/glass-harbor/dimensions/origin-myth"]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route
          path="/worlds/:worldId/dimensions/:dimensionId"
          element={<DimensionPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );
}

describe("DimensionPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the dimension title and summary textarea", async () => {
    renderDimensionPage(buildApi());

    expect(await screen.findByRole("heading", { name: "起源母题" })).toBeTruthy();
    expect(screen.getByLabelText("总览摘要")).toBeTruthy();
  });

  it("can add, edit, and remove a reference (引用) row", async () => {
    const api = buildApi({
      listEntities: vi.fn().mockResolvedValue([
        {
          id: "tide-oracle",
          kind: "character",
          name: "Tide Oracle",
          summary: "A living witness"
        }
      ])
    });

    renderDimensionPage(api);

    expect(await screen.findByRole("heading", { name: "起源母题" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "添加直接引用" }));
    fireEvent.change(screen.getByLabelText("引用实体"), {
      target: { value: "tide-oracle" }
    });
    fireEvent.change(screen.getByLabelText("引用说明"), {
      target: { value: "直接引用说明" }
    });

    expect((screen.getByLabelText("引用实体") as HTMLSelectElement).value).toBe("tide-oracle");
    expect(screen.getByRole("option", { name: "Tide Oracle" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "删除引用" }));

    expect(screen.queryByLabelText("引用实体")).toBeNull();
  });

  it("can add a new sub-section and edit its title and body", async () => {
    renderDimensionPage(buildApi());

    expect(await screen.findByRole("heading", { name: "起源母题" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "添加子版面" }));

    const titleInput = screen.getByLabelText("标题");
    fireEvent.change(titleInput, { target: { value: "神话起源" } });

    const bodyTextarea = screen.getByLabelText("内容");
    fireEvent.change(bodyTextarea, { target: { value: "这是神话的具体描述。" } });

    expect((titleInput as HTMLInputElement).value).toBe("神话起源");
    expect((bodyTextarea as HTMLTextAreaElement).value).toBe("这是神话的具体描述。");
  });

  it("saves the dimension with sections and references", async () => {
    const mockSaveDimension = vi.fn().mockResolvedValue({
      dimension_id: "origin-myth",
      title: "起源母题",
      summary: "新总览",
      structure: {
        thesis: "",
        current_conclusion: "",
        preconditions: [],
        carriers: [],
        main_tensions: [],
        failure_effects: [],
        affects: [],
        depends_on: [],
        open_points: []
      },
      essay: {
        definition: "",
        operation: "",
        exceptions: "",
        typical_scenes: "",
        misreading: "",
        narrative_value: ""
      },
      sections: [],
      evidence: [],
      review: { status: "draft", progress: 0, issue_count: 0 },
      llm_workspace: {
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: [],
        section_suggestions: []
      },
      updated_at: "2026-04-11T00:00:00.000Z"
    });

    const api = buildApi({ saveDimension: mockSaveDimension });

    renderDimensionPage(api);

    fireEvent.change(await screen.findByLabelText("总览摘要"), {
      target: { value: "新总览" }
    });

    fireEvent.click(screen.getByRole("button", { name: "保存维度" }));

    await waitFor(() =>
      expect(mockSaveDimension).toHaveBeenCalledWith(
        "glass-harbor",
        "origin-myth",
        expect.objectContaining({
          summary: "新总览",
          sections: expect.any(Array)
        })
      )
    );
  });

  it("triggers AI section suggestion and shows it in the AI panel", async () => {
    const sectionSuggestion = {
      section_id: "",
      content: "AI 为该子版面生成的建议内容。",
      reason: "为空白章节提供起草建议。"
    };

    const suggestDimensionSection = vi.fn().mockImplementation(
      (_worldId, _dimensionId, sectionId) =>
        Promise.resolve({
          structure_suggestions: [],
          essay_suggestions: [],
          evidence_suggestions: [],
          section_suggestions: [{ ...sectionSuggestion, section_id: sectionId }]
        })
    );

    const api = buildApi({ suggestDimensionSection });

    renderDimensionPage(api);

    expect(await screen.findByRole("heading", { name: "起源母题" })).toBeTruthy();

    // Add a section first
    fireEvent.click(screen.getByRole("button", { name: "添加子版面" }));

    // Trigger AI
    fireEvent.click(screen.getByRole("button", { name: "AI 生成内容" }));

    expect(await screen.findByText("AI 为该子版面生成的建议内容。")).toBeTruthy();
    expect(suggestDimensionSection).toHaveBeenCalledTimes(1);

    // Adopt
    fireEvent.click(screen.getByRole("button", { name: "采纳内容" }));

    // The reason text should be gone (suggestion removed from AI panel)
    expect(screen.queryByText("为空白章节提供起草建议。")).toBeNull();
    // The content should now be in the section body
    expect((screen.getByLabelText("内容") as HTMLTextAreaElement).value).toBe(
      "AI 为该子版面生成的建议内容。"
    );
  });

  it("keeps evidence suggestions staged until the user adopts them", async () => {
    const api = buildApi({
      listEntities: vi.fn().mockResolvedValue([
        {
          id: "harbor-myth",
          kind: "rule",
          name: "Harbor Myth",
          summary: "Canonical doctrine"
        }
      ]),
      suggestDimensionSection: vi.fn().mockResolvedValue({
        structure_suggestions: [],
        essay_suggestions: [],
        evidence_suggestions: [
          {
            entity_id: "harbor-myth",
            entity_kind: "rule",
            group_id: "direct",
            reason: "Add the canonized harbor myth as direct evidence."
          }
        ],
        section_suggestions: []
      })
    });

    renderDimensionPage(api);

    fireEvent.click(await screen.findByRole("button", { name: "添加子版面" }));
    fireEvent.click(await screen.findByRole("button", { name: "AI 生成内容" }));

    expect(
      await screen.findByText("Add the canonized harbor myth as direct evidence.")
    ).toBeTruthy();
    expect(screen.queryByLabelText("引用实体")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "添加引用行" }));

    expect((screen.getByLabelText("引用实体") as HTMLSelectElement).value).toBe("harbor-myth");
  });
});
