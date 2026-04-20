import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../lib/api-client";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("api client", () => {
  it("posts feature generation requests and parses mountain markers", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          markers: [
            {
              id: "map-1-mountain-1",
              kind: "mountain",
              x: 320,
              y: 240,
              name: "Storm Crown"
            }
          ],
          labels: [
            {
              id: "map-1-mountain-1-label",
              text: "Storm Crown",
              x: 334,
              y: 226,
              target_id: "map-1-mountain-1"
            }
          ],
          settlements: [],
          resources: []
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient("http://127.0.0.1:3001");
    const result = await client.generateMapFeatures("glass-harbor", "map-1", {
      feature: "mountains",
      count: 3,
      context: "northern ridge"
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:3001/api/worlds/glass-harbor/maps/map-1/generate-features",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          feature: "mountains",
          count: 3,
          context: "northern ridge"
        })
      })
    );
    expect(result.markers[0]?.kind).toBe("mountain");
    expect(result.settlements).toEqual([]);
    expect(result.resources).toEqual([]);
    expect(result.labels[0]?.target_id).toBe("map-1-mountain-1");
  });

  it("posts character roleplay requests with session and snapshot payloads", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          session_id: "session-1",
          reply: {
            action: "Lin glances at the door.",
            speech: "I still remember the ledger."
          },
          messages: [
            {
              id: "u1",
              role: "user",
              action: "Tap the table once.",
              speech: "Do you remember the ledger?",
              created_at: "2026-04-18T00:00:00.000Z"
            },
            {
              id: "a1",
              role: "assistant",
              action: "Lin glances at the door.",
              speech: "I still remember the ledger.",
              created_at: "2026-04-18T00:00:01.000Z"
            }
          ],
          debug: {
            provider: "fake",
            model: "deterministic-fallback",
            memory_query: {
              text: "Do you remember the ledger?",
              tags: ["lin-warden"],
              session_id: "session-1",
              limit: 6
            },
            tool_policy: {
              query: "Do you remember the ledger?",
              focus_tags: ["remember", "ledger"],
              active_groups: ["normative"],
              decisions: [
                {
                  tool_name: "world-rules",
                  group: "normative",
                  priority: 90,
                  allowed: true,
                  score: 12,
                  reasons: ["Allowed because explicit rule cards are attached to the scene or bindings."]
                }
              ]
            },
            judgment_calls: [],
            memory_hits: [],
            context_blocks: [],
            system_prompt: "You are roleplaying as Lin."
          }
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient("http://127.0.0.1:3001");
    const result = await client.roleplayWithCharacter("glass-harbor", "lin-warden", {
      action: "Tap the table once.",
      speech: "Do you remember the ledger?",
      session_id: "session-1",
      character_snapshot: {
        id: "lin-warden",
        kind: "character",
        name: "Lin",
        summary: "Harbor investigator.",
        status: "draft",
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
        inventory: [],
        created_at: "2026-04-07T00:00:00.000Z",
        updated_at: "2026-04-07T00:00:00.000Z"
      }
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:3001/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      })
    );
    expect(result.session_id).toBe("session-1");
    expect(result.reply.action).toBe("Lin glances at the door.");
    expect(result.debug.model).toBe("deterministic-fallback");
  });

  it("returns the saved character payload from saveCharacter", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: "lin-warden",
          kind: "character",
          name: "Lin",
          summary: "Harbor investigator.",
          status: "draft",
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
            version: 1,
            containers: [],
            entries: [
              {
                id: "grid-entry-1",
                entry_type: "item",
                container_id: "field-kit",
                x: 0,
                y: 0,
                width: 1,
                height: 1,
                title: "Iron Dagger",
                summary: "A simple iron dagger.",
                note: "",
                tags: ["Item"],
                quantity: 1,
                source: {
                  kind: "card",
                  card_id: "iron-dagger"
                }
              }
            ]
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
          image_url: "/api/worlds/glass-harbor/assets/lin-avatar.png",
          inventory: [
            {
              item_id: "iron-dagger",
              quantity: 1,
              note: ""
            }
          ],
          created_at: "2026-04-07T00:00:00.000Z",
          updated_at: "2026-04-19T00:00:00.000Z"
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient("http://127.0.0.1:3001");
    const result = await client.saveCharacter("glass-harbor", {
      id: "lin-warden",
      kind: "character",
      name: "Lin",
      summary: "Harbor investigator.",
      status: "draft",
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
        version: 1,
        containers: [],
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
      inventory: [],
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:3001/api/worlds/glass-harbor/characters/lin-warden",
      expect.objectContaining({
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        }
      })
    );
    expect(result.updated_at).toBe("2026-04-19T00:00:00.000Z");
    expect(result.image_url).toBe(
      "http://127.0.0.1:3001/api/worlds/glass-harbor/assets/lin-avatar.png"
    );
    expect(result.inventory).toEqual([
      expect.objectContaining({
        item_id: "iron-dagger",
        quantity: 1
      })
    ]);
  });

  it("normalizes generated image asset URLs against the API base URL", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          url: "/api/worlds/glass-harbor/assets/generated-avatar.png"
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient("http://127.0.0.1:3001");
    const result = await client.generateImage("glass-harbor", {
      prompt: "a harbor investigator portrait",
      provider: "openai-images"
    });

    expect(result.url).toBe(
      "http://127.0.0.1:3001/api/worlds/glass-harbor/assets/generated-avatar.png"
    );
  });

  it("lists, creates, reads, and deletes character dialogues", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              id: "dialogue-1",
              character_id: "lin-warden",
              title: "Shrine Night",
              scene: "Shrine vault",
              time_label: "Midnight",
              participants: "@Captain Sera",
              references: [
                {
                  entity_id: "captain-sera",
                  kind: "character",
                  name: "Captain Sera",
                  field: "participants"
                }
              ],
              message_count: 0,
              last_preview: "",
              created_at: "2026-04-18T00:00:00.000Z",
              updated_at: "2026-04-18T00:00:00.000Z"
            }
          ]),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json"
            }
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "dialogue-2",
            character_id: "lin-warden",
            created_at: "2026-04-18T00:10:00.000Z",
            updated_at: "2026-04-18T00:10:00.000Z",
            metadata: {
              title: "Tidal Pact",
              scene: "Shrine vault with @Captain Sera",
              time_label: "Before dawn",
              participants: "@Captain Sera",
              story_direction: "Trace the dragon rumor back to the ridge.",
              auto_turn_limit: 6,
              references: [
                {
                  entity_id: "captain-sera",
                  kind: "character",
                  name: "Captain Sera",
                  field: "participants"
                }
              ]
            },
            messages: []
          }),
          {
            status: 201,
            headers: {
              "Content-Type": "application/json"
            }
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "dialogue-2",
            character_id: "lin-warden",
            created_at: "2026-04-18T00:10:00.000Z",
            updated_at: "2026-04-18T00:11:00.000Z",
            metadata: {
              title: "Tidal Pact",
              scene: "Shrine vault with @Captain Sera",
              time_label: "Before dawn",
              participants: "@Captain Sera",
              story_direction: "Trace the dragon rumor back to the ridge.",
              auto_turn_limit: 6,
              references: [
                {
                  entity_id: "captain-sera",
                  kind: "character",
                  name: "Captain Sera",
                  field: "participants"
                }
              ]
            },
            messages: [
              {
                id: "u1",
                role: "user",
                action: "",
                speech: "Do you remember the ledger?",
                created_at: "2026-04-18T00:11:00.000Z"
              }
            ]
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json"
            }
          }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ deleted_id: "dialogue-2" }), {
          status: 200,
          headers: {
            "Content-Type": "application/json"
          }
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const client = createApiClient("http://127.0.0.1:3001");
    const list = await client.listCharacterDialogues("glass-harbor", "lin-warden", {
      limit: 20,
      query: "Shrine"
    });
    const created = await client.createCharacterDialogue("glass-harbor", "lin-warden", {
      metadata: {
        title: "Tidal Pact",
        scene: "Shrine vault with @Captain Sera",
        time_label: "Before dawn",
        participants: "@Captain Sera",
        story_direction: "Trace the dragon rumor back to the ridge.",
        auto_turn_limit: 6,
        references: [
          {
            entity_id: "captain-sera",
            kind: "character",
            name: "Captain Sera",
            field: "participants"
          }
        ]
      }
    });
    const loaded = await client.getCharacterDialogue("glass-harbor", "lin-warden", "dialogue-2");
    await client.deleteCharacterDialogue("glass-harbor", "lin-warden", "dialogue-2");

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:3001/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues?limit=20&query=Shrine"
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:3001/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "http://127.0.0.1:3001/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues/dialogue-2"
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      "http://127.0.0.1:3001/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues/dialogue-2",
      expect.objectContaining({
        method: "DELETE"
      })
    );
    expect(list[0]?.title).toBe("Shrine Night");
    expect(created.metadata.participants).toBe("@Captain Sera");
    expect(created.metadata.story_direction).toBe("Trace the dragon rumor back to the ridge.");
    expect(created.metadata.auto_turn_limit).toBe(6);
    expect(loaded.messages).toHaveLength(1);
  });
});
