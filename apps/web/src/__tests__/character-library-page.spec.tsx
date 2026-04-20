import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { CharacterLibraryPage } from "../pages/character-library-page";

function buildCharacter(overrides: Record<string, unknown> = {}) {
  return {
    id: "character-id",
    kind: "character" as const,
    name: "未命名人物",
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
      strength: 10,
      constitution: 15,
      technique: 20,
      intelligence: 30,
      faith: 40,
      charisma: 50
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
      hp_current: 10,
      hp_max: 10,
      mp_current: 0,
      mp_max: 0
    },
    skills: [],
    created_at: "2026-04-06T00:00:00.000Z",
    updated_at: "2026-04-06T00:00:00.000Z",
    ...overrides
  };
}

describe("CharacterLibraryPage", () => {
  it("renders character dossiers and creates a new character profile from the library", async () => {
    const api = {
      listCharacters: vi.fn().mockResolvedValue([
        buildCharacter({
          id: "warden-lin",
          name: "林卫",
          summary: "Harbor investigator."
        })
      ]),
      saveCharacter: vi.fn().mockImplementation(async (_worldId, character) => character),
      deleteEntity: vi.fn().mockResolvedValue({
        deleted_id: "warden-lin",
        deleted_kind: "character",
        cleaned_relationship_rows: 0,
        cleaned_skill_rows: 0
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters"
            element={<CharacterLibraryPage api={api as never} />}
          />
          <Route path="/worlds/:worldId/characters/:characterId" element={<p>Character Route</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("林卫")).toBeTruthy();
    expect(screen.getByRole("link", { name: "林卫" }).getAttribute("href")).toBe(
      "/worlds/glass-harbor/characters/warden-lin"
    );
    expect(screen.getByText("Harbor investigator.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "新建人物档案" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          kind: "character",
          name: "未命名人物"
        })
      )
    );

    expect(await screen.findByText("Character Route")).toBeTruthy();
  });

  it("shows 人物介绍 fallback wording in the library", async () => {
    const api = {
      listCharacters: vi.fn().mockResolvedValue([buildCharacter()]),
      saveCharacter: vi.fn().mockImplementation(async (_worldId, character) => character),
      deleteEntity: vi.fn().mockResolvedValue({
        deleted_id: "character-id",
        deleted_kind: "character",
        cleaned_relationship_rows: 0,
        cleaned_skill_rows: 0
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters"
            element={<CharacterLibraryPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("暂时还没有人物介绍。")).toBeTruthy();
    expect(screen.queryByText("暂时还没有摘要。")).toBeNull();
  });

  it("deletes selected characters from the library page", async () => {
    const api = {
      listCharacters: vi.fn().mockResolvedValue([
        buildCharacter({
          id: "warden-lin",
          name: "林卫",
          summary: "Harbor investigator."
        }),
        buildCharacter({
          id: "scribe-yan",
          name: "严书记",
          summary: "Archive keeper."
        })
      ]),
      saveCharacter: vi.fn().mockImplementation(async (_worldId, character) => character),
      deleteEntity: vi.fn().mockResolvedValue({
        deleted_id: "warden-lin",
        deleted_kind: "character",
        cleaned_relationship_rows: 0,
        cleaned_skill_rows: 0
      })
    };

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters"
            element={<CharacterLibraryPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("林卫")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "选择 林卫" }));
    const deleteButtons = screen.getAllByRole("button", { name: "删除所选" });
    fireEvent.click(deleteButtons.find((btn) => !btn.hasAttribute("disabled"))!);
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }));

    await waitFor(() =>
      expect(api.deleteEntity).toHaveBeenCalledWith("glass-harbor", "character", "warden-lin")
    );

    expect(screen.queryByText("林卫")).toBeNull();
    expect(screen.getByText("严书记")).toBeTruthy();
    expect(screen.getByText("已删除 1 份人物档案。")).toBeTruthy();
  });
});
