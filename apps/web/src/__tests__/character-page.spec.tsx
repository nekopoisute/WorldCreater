import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CharacterPage } from "../pages/character-page";

function buildCharacter() {
  return {
    id: "lin-warden",
    kind: "character" as const,
    name: "Lin",
    summary: "Harbor investigator.",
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
      strength: 4,
      technique: 7,
      intelligence: 9,
      faith: 3,
      charisma: 5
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
      hp_max: 14,
      mp_current: 3,
      mp_max: 5
    },
    skills: [],
    inventory: [],
    created_at: "2026-04-07T00:00:00.000Z",
    updated_at: "2026-04-07T00:00:00.000Z"
  };
}

function buildCharacterSkill() {
  return {
    id: "arc-blade",
    kind: "character-skill" as const,
    name: "\u5f27\u5149\u5203",
    category: "\u6218\u6597",
    description: "\u4ee5\u5149\u5f27\u5207\u5165\u654c\u9635\u3002",
    prerequisites: "",
    source: "\u4eba\u7269\u6280\u80fd\u5e93",
    restrictions: "",
    created_at: "2026-04-07T00:00:00.000Z"
  };
}

function buildApi(overrides: Record<string, unknown> = {}) {
  return {
    getCharacter: vi.fn().mockResolvedValue(buildCharacter()),
    listEntities: vi.fn().mockResolvedValue([]),
    listCharacterSkills: vi.fn().mockResolvedValue([]),
    listCards: vi.fn().mockResolvedValue([]),
    saveCharacter: vi.fn().mockResolvedValue(undefined),
    uploadAsset: vi.fn().mockResolvedValue({ url: "" }),
    generateImage: vi.fn().mockResolvedValue({ url: "" }),
    ...overrides
  };
}

describe("CharacterPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the character name as the page title instead of the legacy title field", async () => {
    const api = buildApi();

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters/:characterId"
            element={<CharacterPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    const heading = await screen.findByRole("heading", { name: "Lin" });
    expect(heading.className).toContain("character-profile-editor__title");
    expect(screen.queryByLabelText("Title")).toBeNull();
  });

  it("shows an editable radar chart and writes structured sections", async () => {
    const api = buildApi();

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters/:characterId"
            element={<CharacterPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText("基础信息")).toBeTruthy();
    expect((screen.getByLabelText("力量") as HTMLInputElement).value).toBe("4");
    expect(screen.getByTestId("attribute-radar")).toBeTruthy();
    expect(screen.queryByText("drag to edit")).toBeNull();
  });

  it("edits character attributes and saves them with the profile", async () => {
    const api = buildApi();

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters/:characterId"
            element={<CharacterPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    const strengthInput = (await screen.findByLabelText("\u529b\u91cf")) as HTMLInputElement;
    fireEvent.change(strengthInput, { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u4eba\u7269" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          attributes: expect.objectContaining({
            strength: 7
          })
        })
      )
    );
  });

  it("assigns a character skill from the skill library and saves it with the profile", async () => {
    const api = buildApi({
      listCharacterSkills: vi.fn().mockResolvedValue([buildCharacterSkill()])
    });

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters/:characterId"
            element={<CharacterPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    // Open the picker and add the skill
    fireEvent.click(await screen.findByRole("button", { name: "+ \u6dfb\u52a0\u6280\u80fd" }));
    fireEvent.click(screen.getByRole("button", { name: "\u5f27\u5149\u5203" }));
    // Edit level directly in the tree node
    fireEvent.change(screen.getByLabelText("\u5f27\u5149\u5203 \u7b49\u7ea7"), {
      target: { value: "4" }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u4eba\u7269" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          skills: [
            {
              skill_id: "arc-blade",
              value: 4,
              description: ""
            }
          ]
        })
      )
    );
  });

  it("edits and saves the character name and intro", async () => {
    const api = buildApi();

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters/:characterId"
            element={<CharacterPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    const nameInput = (await screen.findByDisplayValue("Lin")) as HTMLInputElement;
    fireEvent.change(nameInput, { target: { value: "Lin Warden" } });
    expect(screen.getByLabelText("简短介绍")).toBeTruthy();
    fireEvent.change(screen.getByDisplayValue("Harbor investigator."), {
      target: { value: "Senior harbor investigator." }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u4eba\u7269" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          id: "lin-warden",
          name: "Lin Warden",
          summary: "Senior harbor investigator."
        })
      )
    );

    expect(await screen.findByText("\u4eba\u7269\u5df2\u4fdd\u5b58\u3002")).toBeTruthy();
  });

  it("does not expose deletion on the character detail page", async () => {
    const api = buildApi();

    render(
      <MemoryRouter
        initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
      >
        <Routes>
          <Route
            path="/worlds/:worldId/characters/:characterId"
            element={<CharacterPage api={api as never} />}
          />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: "Lin" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Delete Character" })).toBeNull();
  });
});
