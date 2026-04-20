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
      constitution: 8,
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
    knowledge_bindings: [],
    grid_inventory: {
      version: 1 as const,
      containers: [
        {
          id: "field-kit",
          title: "随身物品栏",
          kind: "items" as const,
          columns: 8,
          rows: 6,
          note: ""
        },
        {
          id: "knowledge-archive",
          title: "知识库",
          kind: "knowledge" as const,
          columns: 10,
          rows: 10,
          note: ""
        }
      ],
      entries: []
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
    image_url: "https://example.com/lin-initial.png",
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

function buildDialogueSummary() {
  return {
    id: "dialogue-1",
    character_id: "lin-warden",
    title: "Shrine Night",
    scene: "Shrine vault",
    time_label: "Midnight",
    participants: "Lin, @Captain Sera",
    references: [
      {
        entity_id: "captain-sera",
        kind: "character" as const,
        name: "Captain Sera",
        field: "participants" as const
      }
    ],
    message_count: 0,
    last_preview: "",
    created_at: "2026-04-18T00:00:00.000Z",
    updated_at: "2026-04-18T00:00:00.000Z"
  };
}

function buildDialogue() {
  return {
    id: "dialogue-1",
    character_id: "lin-warden",
    created_at: "2026-04-18T00:00:00.000Z",
    updated_at: "2026-04-18T00:00:00.000Z",
    metadata: {
      title: "Shrine Night",
      scene: "Shrine vault",
      time_label: "Midnight",
      participants: "Lin, @Captain Sera",
      references: [
        {
          entity_id: "captain-sera",
          kind: "character" as const,
          name: "Captain Sera",
          field: "participants" as const
        }
      ]
    },
    messages: []
  };
}

function buildApi(overrides: Record<string, unknown> = {}) {
  return {
    getCharacter: vi.fn().mockResolvedValue(buildCharacter()),
    listEntities: vi.fn().mockResolvedValue([
      {
        id: "captain-sera",
        kind: "character" as const,
        name: "Captain Sera",
        summary: "Night courier",
        status: "stable" as const,
        image_url: "https://example.com/captain-sera.png"
      }
    ]),
    listCharacterSkills: vi.fn().mockResolvedValue([]),
    listCards: vi.fn().mockResolvedValue([
      {
        id: "harbor-ledger-law",
        type: "rule",
        title: "Harbor Ledger Law",
        summary: "Port law for shrine ledgers.",
        image_url: "https://example.com/ledger-law.png",
        tags: [],
        status: "stable" as const,
        fields: {},
        references: [],
        source: { kind: "user", created_at: "2026-04-07T00:00:00.000Z" }
      },
      {
        id: "iron-dagger",
        type: "item",
        title: "Iron Dagger",
        summary: "A simple iron dagger.",
        image_url: "https://example.com/dagger.png",
        tags: [],
        status: "stable" as const,
        fields: {},
        references: [],
        source: { kind: "user", created_at: "2026-04-07T00:00:00.000Z" }
      }
    ]),
    listDimensions: vi.fn().mockResolvedValue([
      {
        dimension_id: "origin-myth",
        title: "起源神话",
        summary: "A drowned oracle founded the harbor.",
        sections: [
          {
            id: "definition",
            title: "定义",
            body: "The port believes it was founded by a drowned oracle.",
            order: 0,
            pinned: false
          }
        ]
      }
    ]),
    saveCharacter: vi.fn().mockImplementation(async (_worldId, character) => character),
    listCharacterDialogues: vi.fn().mockResolvedValue([buildDialogueSummary()]),
    getCharacterDialogue: vi.fn().mockResolvedValue(buildDialogue()),
    createCharacterDialogue: vi.fn().mockImplementation(async (_worldId, _characterId, input) => ({
      ...buildDialogue(),
      metadata: {
        title: input?.metadata?.title ?? "",
        scene: input?.metadata?.scene ?? "",
        time_label: input?.metadata?.time_label ?? "",
        participants: input?.metadata?.participants ?? "",
        references: input?.metadata?.references ?? []
      }
    })),
    deleteCharacterDialogue: vi.fn().mockResolvedValue(undefined),
    roleplayWithCharacter: vi.fn().mockResolvedValue({
      session_id: "dialogue-1",
      reply: {
        action: "Lin lowers her voice.",
        speech: "I still remember the ledger."
      },
      messages: [
        {
          id: "u1",
          role: "user",
          action: "Lean closer to the table.",
          speech: "Do you remember the ledger?",
          created_at: "2026-04-18T00:00:00.000Z"
        },
        {
          id: "a1",
          role: "assistant",
          action: "Lin lowers her voice.",
          speech: "I still remember the ledger.",
          created_at: "2026-04-18T00:00:01.000Z"
        }
      ],
      debug: {
        provider: "fake",
        model: "deterministic-fallback",
        memory_query: {
          text: "Do you remember the ledger?",
          tags: ["lin-warden", "ledger"],
          session_id: "dialogue-1",
          limit: 6
        },
        tool_policy: {
          query: "Do you remember the ledger?",
          focus_tags: ["remember", "ledger"],
          active_groups: ["normative"],
          decisions: [
            {
              tool_name: "world-rules" as const,
              group: "normative" as const,
              priority: 90,
              allowed: true,
              score: 12,
              reasons: ["Allowed because explicit rule cards are attached to the scene or bindings."]
            },
            {
              tool_name: "relationship-judgment" as const,
              group: "social" as const,
              priority: 75,
              allowed: false,
              score: 0,
              reasons: ["Blocked because the current turn does not show enough social signals for this tool."]
            }
          ]
        },
        judgment_calls: [
          {
            tool_name: "world-rules" as const,
            status: "executed" as const,
            reason: "Check explicit rules, laws, and hard constraints relevant to the current turn.",
            query: "Do you remember the ledger?",
            inputs: {
              tags: ["ledger"],
              entity_ids: ["harbor-ledger-law"],
              attribute_ids: [],
              skill_ids: []
            },
            outputs: [
              {
                label: "World rule: Harbor Ledger Law",
                source: "judgment-tool:world-rules",
                text: "Unsealed ledgers are forbidden from leaving the shrine vault.",
                score: 8,
                tags: ["ledger", "law"]
              }
            ]
          }
        ],
        memory_hits: [
          {
            memory: {
              id: "diary-1",
              character_id: "lin-warden",
              session_id: "dialogue-1",
              kind: "diary",
              source: "session-diary",
              title: "Dialogue Turn",
              text: "User said: Do you remember the ledger?",
              tags: ["ledger"],
              created_at: "2026-04-18T00:00:01.000Z",
              updated_at: "2026-04-18T00:00:01.000Z"
            },
            score: 34,
            reasons: ["scope-match", "token-overlap:ledger"]
          }
        ],
        context_blocks: [
          {
            label: "diary:Dialogue Turn",
            source: "session-diary",
            text: "User said: Do you remember the ledger?"
          }
        ],
        system_prompt: "You are roleplaying as Lin."
      }
    }),
    uploadAsset: vi.fn().mockResolvedValue({ url: "" }),
    generateImage: vi.fn().mockResolvedValue({ url: "" }),
    generateImagePrompt: vi.fn().mockResolvedValue({ prompt: "" }),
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

    expect(await screen.findByText("基础属性")).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u89d2\u8272" }));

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
    fireEvent.click(await screen.findByRole("button", { name: "+ \u4e60\u5f97\u6280\u80fd" }));
    fireEvent.click(screen.getByRole("button", { name: "\u5f27\u5149\u5203" }));
    // Edit level directly in the tree node
    fireEvent.change(screen.getByLabelText("\u5f27\u5149\u5203 \u7b49\u7ea7"), {
      target: { value: "4" }
    });
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u89d2\u8272" }));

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

  it("saves indexed knowledge entries from existing sources with the character profile", async () => {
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

    await screen.findByRole("heading", { name: "Lin" });
    fireEvent.click(screen.getByRole("button", { name: "加入信息" }));
    fireEvent.click(await screen.findByRole("button", { name: "Harbor Ledger Law" }));
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u89d2\u8272" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          grid_inventory: expect.objectContaining({
            entries: expect.arrayContaining([
              expect.objectContaining({
                entry_type: "knowledge",
                title: "Harbor Ledger Law",
                knowledge_scope: "common-sense",
                summary: "Port law for shrine ledgers.",
                source: expect.objectContaining({
                  kind: "card",
                  card_id: "harbor-ledger-law"
                })
              })
            ])
          }),
          knowledge_bindings: [
            expect.objectContaining({
              card_id: "harbor-ledger-law",
              scope: "common-sense",
              label: "Harbor Ledger Law"
            })
          ]
        })
      )
    );
  });

  it("saves indexed item entries from existing cards with the character profile", async () => {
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

    await screen.findByRole("heading", { name: "Lin" });
    fireEvent.click(screen.getByRole("button", { name: "加入物品" }));
    fireEvent.click(await screen.findByRole("button", { name: "Iron Dagger" }));
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u89d2\u8272" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          grid_inventory: expect.objectContaining({
            entries: expect.arrayContaining([
              expect.objectContaining({
                entry_type: "item",
                title: "Iron Dagger",
                source: expect.objectContaining({
                  kind: "card",
                  card_id: "iron-dagger"
                })
              })
            ])
          }),
          inventory: [
            expect.objectContaining({
              item_id: "iron-dagger",
              quantity: 1,
              note: ""
            })
          ]
        })
      )
    );
  });

  it("auto-saves inventory changes immediately after adding an indexed item", async () => {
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

    await screen.findByRole("heading", { name: "Lin" });
    fireEvent.click(screen.getByRole("button", { name: "加入物品" }));
    fireEvent.click(await screen.findByRole("button", { name: "Iron Dagger" }));

    await waitFor(() =>
      expect(api.saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          inventory: [
            expect.objectContaining({
              item_id: "iron-dagger",
              quantity: 1
            })
          ],
          grid_inventory: expect.objectContaining({
            entries: expect.arrayContaining([
              expect.objectContaining({
                entry_type: "item",
                source: expect.objectContaining({
                  kind: "card",
                  card_id: "iron-dagger"
                })
              })
            ])
          })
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
    fireEvent.click(screen.getByRole("button", { name: "\u4fdd\u5b58\u89d2\u8272" }));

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

    expect(await screen.findByText("\u89d2\u8272\u6863\u6848\u5df2\u94ed\u523b\u3002")).toBeTruthy();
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

  it("sends the current character snapshot to roleplay and renders debug memory hits", async () => {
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

    fireEvent.change(await screen.findByDisplayValue("Harbor investigator."), {
      target: { value: "Senior harbor investigator guarding the ledger." }
    });
    fireEvent.change(screen.getByTestId("character-roleplay-action-input"), {
      target: { value: "Lean closer to the table." }
    });
    fireEvent.change(screen.getByTestId("character-roleplay-speech-input"), {
      target: { value: "Do you remember the ledger?" }
    });
    fireEvent.click(screen.getByTestId("character-roleplay-send"));

    await waitFor(() =>
      expect(api.roleplayWithCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        "lin-warden",
        expect.objectContaining({
          action: "Lean closer to the table.",
          speech: "Do you remember the ledger?",
          character_snapshot: expect.objectContaining({
            summary: "Senior harbor investigator guarding the ledger."
          })
        })
      )
    );

    expect(await screen.findByText(/I still remember the ledger\./)).toBeTruthy();
    expect(screen.getByText("Lean closer to the table.")).toBeTruthy();
    expect(screen.getByText("Lin lowers her voice.")).toBeTruthy();
    expect((await screen.findAllByText(/Do you remember the ledger\?/)).length).toBeGreaterThan(0);
    expect(screen.getByText(/active groups: normative/)).toBeTruthy();
    expect(screen.getByText(/Blocked because the current turn does not show enough social signals/)).toBeTruthy();
    expect(screen.getByText(/scope-match/)).toBeTruthy();
    expect(screen.getByText(/session-diary/)).toBeTruthy();
  });

  it("keeps the dialogue library hidden until opened", async () => {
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

    await screen.findByRole("heading", { name: "Lin" });
    expect(screen.queryByTestId("roleplay-library-drawer")).toBeNull();
    fireEvent.click(screen.getByTestId("roleplay-library-toggle"));
    expect(await screen.findByTestId("roleplay-library-drawer")).toBeTruthy();
  });

  it("uses the character image prompt endpoint from the character page", async () => {
    const api = buildApi({
      generateImagePrompt: vi.fn().mockResolvedValue({
        prompt: "fantasy character portrait, Lin, harbor investigator"
      })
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

    await screen.findByRole("heading", { name: "Lin" });
    fireEvent.click(screen.getByRole("button", { name: "自动生成提示词" }));

    await waitFor(() =>
      expect(api.generateImagePrompt).toHaveBeenCalledWith(
        "glass-harbor",
        "lin-warden",
        "character"
      )
    );
  });

  it("generates a character image, saves it, and renders the saved portrait", async () => {
    const saveCharacter = vi
      .fn()
      .mockImplementation(async (_worldId, character) => character);
    const api = buildApi({
      saveCharacter,
      generateImage: vi.fn().mockResolvedValue({
        url: "https://example.com/generated-lin.png"
      })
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

    await screen.findByRole("heading", { name: "Lin" });
    fireEvent.change(screen.getByLabelText("生成提示词"), {
      target: { value: "harbor investigator portrait" }
    });
    fireEvent.click(screen.getByRole("button", { name: "AI 生成图片" }));

    await waitFor(() =>
      expect(saveCharacter).toHaveBeenCalledWith(
        "glass-harbor",
        expect.objectContaining({
          id: "lin-warden",
          image_url: "https://example.com/generated-lin.png"
        })
      )
    );

    expect(await screen.findByText("图片已生成。")).toBeTruthy();
    expect(await screen.findByRole("img", { name: "Lin" })).toBeTruthy();
  });

  it("creates a dialogue with @ references and can delete it from the hidden library", async () => {
    const createdDialogue = {
      id: "dialogue-2",
      character_id: "lin-warden",
      created_at: "2026-04-18T00:10:00.000Z",
      updated_at: "2026-04-18T00:10:00.000Z",
      metadata: {
        title: "Tidal Pact",
        scene: "Shrine vault with @Captain Sera",
        time_label: "Before dawn",
        participants: "@Captain Sera",
        references: [
          {
            entity_id: "captain-sera",
            kind: "character" as const,
            name: "Captain Sera",
            field: "scene" as const
          },
          {
            entity_id: "captain-sera",
            kind: "character" as const,
            name: "Captain Sera",
            field: "participants" as const
          }
        ]
      },
      messages: []
    };
    const createdSummary = {
      ...buildDialogueSummary(),
      id: "dialogue-2",
      title: "Tidal Pact",
      scene: "Shrine vault with @Captain Sera",
      time_label: "Before dawn",
      participants: "@Captain Sera",
      references: createdDialogue.metadata.references,
      updated_at: "2026-04-18T00:10:00.000Z",
      created_at: "2026-04-18T00:10:00.000Z"
    };
    const listCharacterDialogues = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValue([createdSummary]);
    const getCharacterDialogue = vi.fn().mockResolvedValue(createdDialogue);
    const createCharacterDialogue = vi.fn().mockResolvedValue(createdDialogue);
    const deleteCharacterDialogue = vi.fn().mockResolvedValue(undefined);
    const api = buildApi({
      listCharacterDialogues,
      getCharacterDialogue,
      createCharacterDialogue,
      deleteCharacterDialogue
    });
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);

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

    await screen.findByRole("heading", { name: "Lin" });
    fireEvent.click(screen.getByTestId("roleplay-library-toggle"));
    expect(await screen.findByTestId("roleplay-library-drawer")).toBeTruthy();
    fireEvent.change(screen.getByTestId("roleplay-dialogue-title-input"), {
      target: { value: "Tidal Pact" }
    });
    fireEvent.change(screen.getByTestId("roleplay-dialogue-scene-input"), {
      target: { value: "Shrine vault with @Captain Sera" }
    });
    fireEvent.change(screen.getByTestId("roleplay-dialogue-time-input"), {
      target: { value: "Before dawn" }
    });
    fireEvent.change(screen.getByTestId("roleplay-dialogue-participants-input"), {
      target: { value: "@Captain Sera" }
    });
    fireEvent.click(screen.getByTestId("roleplay-dialogue-create-submit"));

    await waitFor(() =>
      expect(createCharacterDialogue).toHaveBeenCalledWith(
        "glass-harbor",
        "lin-warden",
        expect.objectContaining({
          metadata: expect.objectContaining({
            title: "Tidal Pact",
            scene: "Shrine vault with @Captain Sera",
            time_label: "Before dawn",
            participants: "@Captain Sera",
            references: expect.arrayContaining([
              expect.objectContaining({
                entity_id: "captain-sera",
                name: "Captain Sera",
                field: "scene"
              }),
              expect.objectContaining({
                entity_id: "captain-sera",
                name: "Captain Sera",
                field: "participants"
              })
            ])
          })
        })
      )
    );

    fireEvent.click(screen.getByTestId("roleplay-library-toggle"));
    expect(await screen.findByTestId("roleplay-library-drawer")).toBeTruthy();
    expect(await screen.findByTestId("roleplay-dialogue-item-dialogue-2")).toBeTruthy();
    fireEvent.click(screen.getByTestId("roleplay-dialogue-delete-dialogue-2"));

    await waitFor(() =>
      expect(deleteCharacterDialogue).toHaveBeenCalledWith(
        "glass-harbor",
        "lin-warden",
        "dialogue-2"
      )
    );

    expect(confirmSpy).toHaveBeenCalled();
    expect(listCharacterDialogues).toHaveBeenCalledWith(
      "glass-harbor",
      "lin-warden",
      expect.objectContaining({
        limit: 20
      })
    );
  });
});
