import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PackWorkshopPage } from "../pages/pack-workshop-page";

function renderPage(api: Record<string, unknown>) {
  render(
    <MemoryRouter
      initialEntries={["/worlds/glass-harbor/packs"]}
      future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
    >
      <Routes>
        <Route
          path="/worlds/:worldId/packs"
          element={<PackWorkshopPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );
}

function createCharacterRecord() {
  return {
    id: "lin-warden",
    kind: "character" as const,
    name: "Lin",
    summary: "",
    status: "draft" as const,
    basics: {
      aliases: [],
      gender: "",
      age: "",
      identity: "",
      faction_ids: [],
      origin_region_id: null,
      race_or_type: ""
    },
    appearance: {
      description: "",
      body_shape: "",
      outfit: "",
      signature_items: [],
      habits: ""
    },
    personality: {
      traits: [],
      core_desire: "",
      core_fear: "",
      belief: "",
      weakness: "",
      core_conflict: ""
    },
    background: {
      history: "",
      key_events: [],
      trauma_or_turning_points: [],
      current_position_origin: ""
    },
    relationships: [],
    attributes: {
      strength: 1,
      constitution: 1,
      technique: 1,
      intelligence: 1,
      faith: 1,
      charisma: 1
    },
    current_state: {
      physical_state: "",
      mental_state: "",
      disability_or_abnormality: "",
      current_situation: ""
    },
    resources: {
      wealth: ""
    },
    vitals: {
      hp_current: 1,
      hp_max: 1,
      mp_current: 0,
      mp_max: 0
    },
    skills: [],
    created_at: "2026-04-09T00:00:00.000Z",
    updated_at: "2026-04-09T00:00:00.000Z"
  };
}

afterEach(() => {
  cleanup();
});

describe("PackWorkshopPage", () => {
  it("boots a new graph with a fixed root node and output node", async () => {
    const api = {
      listPackGraphs: vi.fn().mockResolvedValue([]),
      savePackGraph: vi.fn(),
      listCharacters: vi.fn().mockResolvedValue([]),
      listCards: vi.fn().mockResolvedValue([]),
      listTimelines: vi.fn().mockResolvedValue([]),
      listAiSkills: vi.fn().mockResolvedValue([]),
      runPackGraph: vi.fn()
    };

    renderPage(api);

    expect(await screen.findByRole("button", { name: /二十五维度/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /卡包输出/i })).toBeTruthy();
  });

  it("shows typed creation actions instead of concrete entity names in the palette", async () => {
    const api = {
      listPackGraphs: vi.fn().mockResolvedValue([]),
      savePackGraph: vi.fn(),
      listCharacters: vi.fn().mockResolvedValue([createCharacterRecord()]),
      listCards: vi.fn().mockResolvedValue([]),
      listTimelines: vi.fn().mockResolvedValue([]),
      listAiSkills: vi.fn().mockResolvedValue([]),
      runPackGraph: vi.fn()
    };

    renderPage(api);

    fireEvent.keyDown(window, { key: " " });

    expect((await screen.findAllByRole("button", { name: "新建人物节点" })).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "加入人物节点 Lin" })).toBeNull();
  });

  it("creates an empty character reference-node", async () => {
    const api = {
      listPackGraphs: vi.fn().mockResolvedValue([]),
      savePackGraph: vi.fn(),
      listCharacters: vi.fn().mockResolvedValue([createCharacterRecord()]),
      listCards: vi.fn().mockResolvedValue([]),
      listTimelines: vi.fn().mockResolvedValue([]),
      listAiSkills: vi.fn().mockResolvedValue([]),
      runPackGraph: vi.fn()
    };

    renderPage(api);

    fireEvent.keyDown(window, { key: " " });
    fireEvent.click((await screen.findAllByRole("button", { name: "新建人物节点" }))[0]!);

    expect(await screen.findByRole("button", { name: /人物节点 \/ 未选择/i })).toBeTruthy();
  });

  it("binds a selected character reference-node through the inspector", async () => {
    const api = {
      listPackGraphs: vi.fn().mockResolvedValue([]),
      savePackGraph: vi.fn(),
      listCharacters: vi.fn().mockResolvedValue([createCharacterRecord()]),
      listCards: vi.fn().mockResolvedValue([]),
      listTimelines: vi.fn().mockResolvedValue([]),
      listAiSkills: vi.fn().mockResolvedValue([]),
      runPackGraph: vi.fn()
    };

    renderPage(api);

    fireEvent.keyDown(window, { key: " " });
    fireEvent.click((await screen.findAllByRole("button", { name: "新建人物节点" }))[0]!);
    fireEvent.click((await screen.findAllByRole("button", { name: /人物节点 \/ 未选择/i }))[0]!);

    expect(await screen.findByRole("option", { name: "Lin" })).toBeTruthy();
    fireEvent.change(await screen.findByLabelText("引用对象"), {
      target: { value: "lin-warden" }
    });

    expect(await screen.findByRole("button", { name: /人物节点 \/ Lin/i })).toBeTruthy();
  });

  it("shows readiness errors until the graph has character, region, and timeline or event", async () => {
    const api = {
      listPackGraphs: vi.fn().mockResolvedValue([]),
      savePackGraph: vi.fn(),
      listCharacters: vi.fn().mockResolvedValue([]),
      listCards: vi.fn().mockResolvedValue([]),
      listTimelines: vi.fn().mockResolvedValue([]),
      listAiSkills: vi.fn().mockResolvedValue([]),
      runPackGraph: vi.fn()
    };

    renderPage(api);

    expect((await screen.findAllByText("至少需要 1 个人物节点。")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("至少需要 1 个地区或地图节点。").length).toBeGreaterThan(0);
  });

  it("runs one ai skill from the inspector and shows the latest result", async () => {
    const readyGraph = {
      id: "glass-harbor-act-one",
      title: "Glass Harbor Act One",
      status: "draft",
      root_node_id: "root-1",
      output_node_id: "output-1",
      nodes: [
        {
          id: "root-1",
          type: "dimension-root",
          position: { x: 80, y: 200 },
          ref_id: null,
          ui: { title: "二十五维度", dimensions: { myth: "active" } }
        },
        {
          id: "character-1",
          type: "character-ref",
          position: { x: 280, y: 80 },
          ref_id: "lin-warden",
          ui: { title: "Lin" }
        },
        {
          id: "region-1",
          type: "region-ref",
          position: { x: 280, y: 220 },
          ref_id: "glass-harbor",
          ui: { title: "Glass Harbor" }
        },
        {
          id: "timeline-1",
          type: "timeline-ref",
          position: { x: 280, y: 360 },
          ref_id: "harbor-crackdown",
          ui: { title: "Harbor Crackdown" }
        },
        {
          id: "output-1",
          type: "pack-output",
          position: { x: 760, y: 220 },
          ref_id: null,
          ui: { title: "卡包输出" }
        },
        {
          id: "skill-1",
          type: "ai-skill-ref",
          position: { x: 1040, y: 220 },
          ref_id: "three-act-outline",
          ui: { title: "Generate Three-Act Outline" }
        }
      ],
      edges: [
        { id: "edge-1", from: "root-1", to: "character-1", kind: "default", validation_state: "valid" },
        { id: "edge-2", from: "root-1", to: "region-1", kind: "default", validation_state: "valid" },
        { id: "edge-3", from: "root-1", to: "timeline-1", kind: "default", validation_state: "valid" },
        { id: "edge-4", from: "character-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-5", from: "region-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-6", from: "timeline-1", to: "output-1", kind: "default", validation_state: "valid" },
        { id: "edge-7", from: "output-1", to: "skill-1", kind: "default", validation_state: "valid" }
      ],
      viewport: { x: 0, y: 0, zoom: 1 }
    };
    const api = {
      listPackGraphs: vi.fn().mockResolvedValue([readyGraph]),
      savePackGraph: vi.fn().mockResolvedValue(readyGraph),
      listCharacters: vi.fn().mockResolvedValue([]),
      listCards: vi.fn().mockResolvedValue([]),
      listTimelines: vi.fn().mockResolvedValue([]),
      listAiSkills: vi.fn().mockResolvedValue([]),
      runPackGraph: vi.fn().mockResolvedValue({
        id: "task-001",
        scope: "pack-graph",
        target_id: "glass-harbor-act-one",
        skill_id: "three-act-outline",
        status: "completed",
        input_snapshot: { output_node_id: "output-1" },
        suggestion_draft: {
          sections: [{ key: "summary", content: "Act I begins at the harbor." }]
        }
      })
    };

    renderPage(api);

    fireEvent.click(await screen.findByRole("button", { name: "运行 Generate Three-Act Outline" }));

    await waitFor(() => expect(api.runPackGraph).toHaveBeenCalled());
    expect(await screen.findByText("Act I begins at the harbor.")).toBeTruthy();
  });
});
