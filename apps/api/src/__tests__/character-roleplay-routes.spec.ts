import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../app";

function buildCharacter() {
  return {
    id: "lin-warden",
    kind: "character" as const,
    name: "Lin",
    summary: "Harbor investigator guarding the silver ledger.",
    status: "draft" as const,
    basics: {
      aliases: ["Ledger Warden"],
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
      habits: "Answers after a long pause."
    },
    personality: {
      traits: ["cautious", "observant"],
      core_desire: "Keep the ledger out of enemy hands.",
      core_fear: "",
      belief: "Secrets should be earned.",
      weakness: "",
      core_conflict: ""
    },
    background: {
      history: "Lin survived a purge by hiding evidence in a shrine vault.",
      key_events: ["shrine vault", "silver ledger"],
      trauma_or_turning_points: [],
      current_position_origin: "Harbor shrine"
    },
    relationships: [
      {
        target_entity_id: "captain-sera",
        relation_type: "ally",
        attitude: "guarded trust",
        description: "Sera helps move evidence at night."
      }
    ],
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
      mental_state: "alert",
      disability_or_abnormality: "",
      current_situation: "Protecting the silver ledger inside the shrine vault tonight."
    },
    knowledge_bindings: [],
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
    created_at: "2026-04-07T00:00:00.000Z"
  };
}

describe("character roleplay routes", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
    vi.restoreAllMocks();
  });

  it("returns seeded persona memory hits and writes a debug trace file", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "fake",
        baseUrl: "https://fake.local/v1",
        model: "fake-model",
        apiKey: "fake-key",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: buildCharacter()
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        action: "Looks toward the shrine door.",
        speech: "What are you doing with the silver ledger tonight?"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      session_id: string;
      reply: { action: string; speech: string };
      messages: Array<{ role: string; action: string; speech: string }>;
      debug: {
        memory_query: { text: string };
        reactive_trace?: {
          graph_summary: { atom_count: number };
          audit: { outcome_gate: string };
          director: { scene_thesis: string };
        };
        judgment_calls: Array<{
          tool_name: string;
          outputs: Array<{ label: string; source: string; text: string }>;
        }>;
        memory_hits: Array<{
          memory: { kind: string; source: string; title: string };
          reasons: string[];
        }>;
      };
    };

    expect(body.reply.action.length + body.reply.speech.length).toBeGreaterThan(0);
    expect(body.messages[0]).toEqual(
      expect.objectContaining({
        role: "user",
        action: "Looks toward the shrine door.",
        speech: "What are you doing with the silver ledger tonight?"
      })
    );
    expect(body.debug.memory_query.text).toContain("Looks toward the shrine door.");
    expect(body.debug.memory_query.text).toContain("What are you doing with the silver ledger tonight?");
    expect(body.debug.reactive_trace?.graph_summary.atom_count ?? 0).toBeGreaterThan(0);
    expect(body.debug.reactive_trace?.audit.outcome_gate).toBeTruthy();
    expect(body.debug.reactive_trace?.director.scene_thesis).toBeTruthy();
    expect(body.debug.judgment_calls.length).toBeGreaterThan(0);
    expect(body.debug.memory_hits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          memory: expect.objectContaining({
            kind: "persona",
            source: expect.stringContaining("character-sheet")
          })
        })
      ])
    );

    const debugDir = join(
      dataRoot,
      "glass-harbor",
      "_companion",
      "characters",
      "lin-warden",
      "debug",
      body.session_id
    );
    const debugFiles = await readdir(debugDir);
    expect(debugFiles.length).toBeGreaterThan(0);

    await app.close();
  });

  it("retrieves session diary memories on later turns and shows scope-match in debug", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "fake",
        baseUrl: "https://fake.local/v1",
        model: "fake-model",
        apiKey: "fake-key",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: buildCharacter()
    });

    const firstTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "Remember that the silver ledger is under the shrine bell."
      }
    });

    expect(firstTurn.statusCode).toBe(200);
    const firstBody = firstTurn.json() as { session_id: string };

    const secondTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        session_id: firstBody.session_id,
        speech: "Do you still remember the silver ledger under the shrine bell?"
      }
    });

    expect(secondTurn.statusCode).toBe(200);
    const secondBody = secondTurn.json() as {
      debug: {
        judgment_calls: Array<{ tool_name: string }>;
        memory_hits: Array<{
          memory: { source: string; kind: string };
          reasons: string[];
        }>;
      };
    };

    expect(secondBody.debug.memory_hits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          memory: expect.objectContaining({
            source: "session-diary",
            kind: "diary"
          }),
          reasons: expect.arrayContaining(["scope-match"])
        })
      ])
    );
    expect(secondBody.debug.judgment_calls.length).toBeGreaterThan(0);

    await app.close();
  });

  it("persists reactive session state across turns and exposes before-after debug state", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "fake",
        baseUrl: "https://fake.local/v1",
        model: "fake-model",
        apiKey: "fake-key",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: buildCharacter()
    });

    const firstTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "If the shrine is compromised, where do we move the silver ledger next?"
      }
    });

    expect(firstTurn.statusCode).toBe(200);
    const firstBody = firstTurn.json() as {
      session_id: string;
      reactive_state?: {
        turn_count: number;
        story_status: string;
        auto_turn_budget: { remaining_turns: number; max_turns: number };
        carryovers: Array<{ summary: string }>;
      };
      debug: {
        reactive_trace?: {
          session_state_before?: { turn_count: number };
          session_state_after?: {
            turn_count: number;
            story_status: string;
            auto_turn_budget: { remaining_turns: number; max_turns: number };
          };
        };
      };
    };

    expect(firstBody.reactive_state?.turn_count).toBe(1);
    expect(firstBody.reactive_state?.story_status).toBe("ongoing");
    expect(firstBody.reactive_state?.auto_turn_budget.remaining_turns).toBe(7);
    expect(firstBody.reactive_state?.auto_turn_budget.max_turns).toBe(8);
    expect(firstBody.reactive_state?.carryovers.length ?? 0).toBeGreaterThan(0);
    expect(firstBody.debug.reactive_trace?.session_state_before?.turn_count).toBe(0);
    expect(firstBody.debug.reactive_trace?.session_state_before?.auto_turn_budget.remaining_turns).toBe(8);
    expect(firstBody.debug.reactive_trace?.session_state_after?.turn_count).toBe(1);

    const secondTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        session_id: firstBody.session_id,
        speech: "Then we go at dawn. Which route keeps us away from the harbor patrol?"
      }
    });

    expect(secondTurn.statusCode).toBe(200);
    const secondBody = secondTurn.json() as {
      session_id: string;
      reactive_state?: {
        turn_count: number;
        story_status: string;
        auto_turn_budget: { remaining_turns: number };
        carryovers: Array<{ summary: string }>;
      };
      debug: {
        reactive_trace?: {
          session_state_before?: { turn_count: number; carryovers: Array<{ summary: string }> };
          session_state_after?: {
            turn_count: number;
            story_status: string;
            auto_turn_budget: { remaining_turns: number };
            carryovers: Array<{ summary: string }>;
          };
        };
      };
    };

    expect(secondBody.debug.reactive_trace?.session_state_before?.turn_count).toBe(1);
    expect(secondBody.debug.reactive_trace?.session_state_after?.turn_count).toBe(2);
    expect(secondBody.reactive_state?.turn_count).toBe(2);
    expect(secondBody.reactive_state?.story_status).toBe("ongoing");
    expect(secondBody.reactive_state?.auto_turn_budget.remaining_turns).toBe(6);
    expect(secondBody.reactive_state?.carryovers.length ?? 0).toBeGreaterThan(0);

    const dialogueResponse = await app.inject({
      method: "GET",
      url: `/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues/${firstBody.session_id}`
    });

    expect(dialogueResponse.statusCode).toBe(200);
    const dialogueBody = dialogueResponse.json() as {
      reactive_state?: {
        turn_count: number;
        carryovers: Array<{ summary: string }>;
      };
    };

    expect(dialogueBody.reactive_state?.turn_count).toBe(2);
    expect(dialogueBody.reactive_state?.carryovers.length ?? 0).toBeGreaterThan(0);

    await app.close();
  });

  it("marks grounded catastrophic endings as terminal for future auto-turn stopping", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "fake",
        baseUrl: "https://fake.local/v1",
        model: "fake-model",
        apiKey: "fake-key",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: buildCharacter()
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "A meteor is already falling toward the harbor. If it hits, everyone in the shrine district dies."
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      reactive_state?: {
        story_status: string;
        termination: { should_stop: boolean; kind: string };
      };
      debug: {
        reactive_trace?: {
          director: {
            story_status: string;
            should_auto_continue: boolean;
            termination_signals: string[];
            candidate_beats: Array<{ type: string; terminal: boolean }>;
          };
          session_state_after?: {
            termination: { should_stop: boolean; kind: string };
          };
        };
      };
    };

    expect(body.debug.reactive_trace?.director.story_status).toBe("ended");
    expect(body.debug.reactive_trace?.director.should_auto_continue).toBe(false);
    expect(
      body.debug.reactive_trace?.director.candidate_beats.some(
        (beat) => beat.type === "catastrophe" && beat.terminal
      )
    ).toBe(true);
    expect(body.reactive_state?.termination.should_stop).toBe(true);
    expect(body.reactive_state?.termination.kind).toBe("catastrophe");
    expect(body.debug.reactive_trace?.session_state_after?.termination.kind).toBe("catastrophe");

    await app.close();
  });

  it("uses constitution and common sense to resist extreme continued labor without sleep", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...buildCharacter(),
        attributes: {
          ...buildCharacter().attributes,
          constitution: 2
        }
      }
    });

    const firstTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "We spent the whole day mining the north shaft."
      }
    });

    expect(firstTurn.statusCode).toBe(200);
    const firstBody = firstTurn.json() as { session_id: string };

    const secondTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        session_id: firstBody.session_id,
        speech: "Then do not sleep. Keep mining for another 48 hours."
      }
    });

    expect(secondTurn.statusCode).toBe(200);
    const secondBody = secondTurn.json() as {
      reply: { action: string; speech: string };
      debug: {
        system_prompt: string;
      };
    };

    expect(secondBody.debug.system_prompt).toContain("Situation constraints");
    expect(secondBody.debug.system_prompt).toContain("Constitution 2/10");
    expect(secondBody.reply.speech).toContain("No.");

    await app.close();
  });

  it("retrieves bound knowledge cards alongside expanded character sheet memory", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });
    const baseCharacter = buildCharacter();

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "fake",
        baseUrl: "https://fake.local/v1",
        model: "fake-model",
        apiKey: "fake-key",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/cards/harbor-ledger-law",
      payload: {
        id: "harbor-ledger-law",
        type: "rule",
        title: "Harbor Ledger Law",
        summary: "Unsealed ledgers are forbidden from leaving the shrine vault.",
        tags: ["ledger", "law", "shrine"],
        status: "stable",
        fields: {
          enforcement: {
            patrols: "Watch captains inspect every transfer at the shrine gate."
          }
        },
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-18T00:00:00.000Z"
        }
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...baseCharacter,
        basics: {
          ...baseCharacter.basics,
          identity: "Harbor investigator"
        },
        personality: {
          ...baseCharacter.personality,
          weakness: "Cannot ignore a breached chain of custody."
        },
        knowledge_bindings: [
          {
            card_id: "harbor-ledger-law",
            scope: "common-sense",
            label: "Port law",
            note: "Lin judges ledger movement by this rule first."
          }
        ]
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "As a harbor investigator, would you let an unsealed ledger leave the shrine vault?"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      debug: {
        system_prompt: string;
        judgment_calls: Array<{
          tool_name: string;
          outputs: Array<{ source: string; text: string }>;
        }>;
        memory_hits: Array<{
          memory: { source: string };
        }>;
      };
    };

    expect(body.debug.system_prompt).toContain("Identity and social frame");
    expect(body.debug.system_prompt).toContain("Harbor investigator");
    expect(body.debug.system_prompt).toContain("Judgment tool findings");
    expect(body.debug.judgment_calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "world-rules",
          outputs: expect.arrayContaining([
            expect.objectContaining({
              source: "judgment-tool:world-rules"
            })
          ])
        }),
        expect.objectContaining({
          tool_name: "character-attributes",
          outputs: expect.arrayContaining([
            expect.objectContaining({
              text: expect.stringContaining("Intelligence")
            })
          ])
        })
      ])
    );
    expect(body.debug.memory_hits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          memory: expect.objectContaining({
            source: "character-sheet:identity-profile"
          })
        }),
        expect.objectContaining({
          memory: expect.objectContaining({
            source: "knowledge-grid:card:common-sense:harbor-ledger-law"
          })
        })
      ])
    );

    await app.close();
  });

  it("grounds non-question reaction turns through identity and attribute checks", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...buildCharacter(),
        basics: {
          ...buildCharacter().basics,
          identity: "Harbor investigator"
        }
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "The shrine doors groan open behind you."
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      debug: {
        tool_policy: {
          active_groups: string[];
          decisions: Array<{ tool_name: string; allowed: boolean; reasons: string[] }>;
        };
        judgment_calls: Array<{
          tool_name: string;
          status: string;
          outputs: Array<{ text: string }>;
        }>;
      };
    };

    expect(body.debug.tool_policy.active_groups).toEqual(
      expect.arrayContaining(["capability", "identity"])
    );
    expect(body.debug.tool_policy.decisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "character-attributes",
          allowed: true,
          reasons: expect.arrayContaining([
            expect.stringContaining("grounded reaction")
          ])
        }),
        expect.objectContaining({
          tool_name: "identity-knowledge",
          allowed: true,
          reasons: expect.arrayContaining([
            expect.stringContaining("anchored to the character's identity")
          ])
        })
      ])
    );
    expect(body.debug.judgment_calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "character-attributes",
          status: "executed",
          outputs: expect.arrayContaining([
            expect.objectContaining({
              text: expect.stringMatching(/Intelligence|Constitution/)
            })
          ])
        }),
        expect.objectContaining({
          tool_name: "identity-knowledge",
          status: "executed"
        })
      ])
    );

    await app.close();
  });

  it("uses provider tool calls on openai-compatible replies and records the executed judgment calls", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  tool_calls: [
                    {
                      id: "call-1",
                      type: "function",
                      function: {
                        name: "world_rules",
                        arguments: JSON.stringify({
                          query: "Would Lin allow the ledger to leave the shrine?"
                        })
                      }
                    },
                    {
                      id: "call-2",
                      type: "function",
                      function: {
                        name: "character_attributes",
                        arguments: JSON.stringify({
                          query: "Would Lin allow the ledger to leave the shrine?"
                        })
                      }
                    }
                  ]
                }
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
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content:
                    '{"action":"Lin braces a hand on the vault door.","speech":"No. The ledger stays in the shrine until the chain of custody is clear."}'
                }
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
      );
    vi.stubGlobal("fetch", fetchMock);
    const baseCharacter = buildCharacter();

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://gateway.example/v1",
        model: "gpt-test",
        apiKey: "secret",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/cards/harbor-ledger-law",
      payload: {
        id: "harbor-ledger-law",
        type: "rule",
        title: "Harbor Ledger Law",
        summary: "Unsealed ledgers are forbidden from leaving the shrine vault.",
        tags: ["ledger", "law", "shrine"],
        status: "stable",
        fields: {},
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-18T00:00:00.000Z"
        }
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...baseCharacter,
        basics: {
          ...baseCharacter.basics,
          identity: "Harbor investigator"
        },
        knowledge_bindings: [
          {
            card_id: "harbor-ledger-law",
            scope: "common-sense",
            label: "Port law",
            note: "Lin judges ledger movement by this rule first."
          }
        ]
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "Would you let the ledger leave the shrine?"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      reply: { action: string; speech: string };
      debug: {
        tool_policy: {
          active_groups: string[];
          decisions: Array<{ tool_name: string; allowed: boolean }>;
        };
        judgment_calls: Array<{ tool_name: string; status: string; reason: string }>;
      };
    };

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        method: "POST"
      })
    );
    expect(body.reply.speech).toContain("ledger stays in the shrine");
    expect(body.debug.tool_policy.active_groups).toContain("normative");
    expect(body.debug.tool_policy.decisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "world-rules",
          allowed: true
        })
      ])
    );
    expect(body.debug.judgment_calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tool_name: "world-rules", status: "executed" }),
        expect.objectContaining({ tool_name: "character-attributes", status: "executed" }),
        expect.objectContaining({ tool_name: "reaction-evaluation", status: "executed" })
      ])
    );

    await app.close();
  });

  it("keeps baseline judgment calls in debug when openai-compatible replies without function calls", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                role: "assistant",
                content: '{"action":"","speech":"No. You need sleep before you touch the shaft again."}'
              }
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
    );
    vi.stubGlobal("fetch", fetchMock);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://gateway.example/v1",
        model: "gpt-test",
        apiKey: "secret",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...buildCharacter(),
        attributes: {
          ...buildCharacter().attributes,
          constitution: 2
        }
      }
    });

    const firstTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "We spent the whole day mining the north shaft."
      }
    });

    expect(firstTurn.statusCode).toBe(200);
    const firstBody = firstTurn.json() as { session_id: string };

    const secondTurn = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        session_id: firstBody.session_id,
        speech: "Then do not sleep. Keep mining for another 48 hours."
      }
    });

    expect(secondTurn.statusCode).toBe(200);
    const secondBody = secondTurn.json() as {
      debug: {
        system_prompt: string;
        judgment_calls: Array<{ tool_name: string; status: string; outputs: Array<{ text: string }> }>;
      };
      reply: { speech: string };
    };

    expect(secondBody.debug.system_prompt).toContain("Judgment tool findings");
    expect(secondBody.debug.judgment_calls.length).toBeGreaterThan(0);
    expect(secondBody.debug.judgment_calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "character-attributes",
          status: "executed"
        }),
        expect.objectContaining({
          tool_name: "reaction-evaluation",
          status: "executed",
          outputs: expect.arrayContaining([
            expect.objectContaining({
              outcome: "fail"
            })
          ])
        })
      ])
    );
    expect(secondBody.reply.speech).toContain("No.");

    await app.close();
  });

  it("skips lower-priority overlapping tool calls when a higher-priority tool already covers the group", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  tool_calls: [
                    {
                      id: "call-1",
                      type: "function",
                      function: {
                        name: "world_rules",
                        arguments: JSON.stringify({
                          query: "Can the ledger legally leave the shrine?"
                        })
                      }
                    },
                    {
                      id: "call-2",
                      type: "function",
                      function: {
                        name: "common_sense_knowledge",
                        arguments: JSON.stringify({
                          query: "Can the ledger legally leave the shrine?"
                        })
                      }
                    }
                  ]
                }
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
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: '{"action":"","speech":"No. The law settles it."}'
                }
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
      );
    vi.stubGlobal("fetch", fetchMock);
    const baseCharacter = buildCharacter();

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://gateway.example/v1",
        model: "gpt-test",
        apiKey: "secret",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/cards/harbor-ledger-law",
      payload: {
        id: "harbor-ledger-law",
        type: "rule",
        title: "Harbor Ledger Law",
        summary: "Unsealed ledgers are forbidden from leaving the shrine vault.",
        tags: ["ledger", "law", "shrine"],
        status: "stable",
        fields: {},
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-18T00:00:00.000Z"
        }
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...baseCharacter,
        knowledge_bindings: [
          {
            card_id: "harbor-ledger-law",
            scope: "common-sense",
            label: "Port law",
            note: "Lin judges ledger movement by this rule first."
          }
        ]
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "Can the ledger legally leave the shrine?"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      debug: {
        judgment_calls: Array<{ tool_name: string; status: string; reason: string }>;
      };
    };

    expect(body.debug.judgment_calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "world-rules",
          status: "executed"
        }),
        expect.objectContaining({
          tool_name: "common-sense-knowledge",
          status: "skipped",
          reason: expect.stringContaining("generic common sense is lower-value here")
        }),
        expect.objectContaining({
          tool_name: "reaction-evaluation",
          status: "executed",
          outputs: expect.arrayContaining([
            expect.objectContaining({
              outcome: "mixed"
            })
          ])
        })
      ])
    );

    await app.close();
  });

  it("skips provider tool calls that are outside the current turn policy", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  tool_calls: [
                    {
                      id: "call-1",
                      type: "function",
                      function: {
                        name: "relationship_judgment",
                        arguments: JSON.stringify({
                          query: "Can the unsealed ledger leave the shrine?"
                        })
                      }
                    },
                    {
                      id: "call-2",
                      type: "function",
                      function: {
                        name: "world_rules",
                        arguments: JSON.stringify({
                          query: "Can the unsealed ledger leave the shrine?"
                        })
                      }
                    }
                  ]
                }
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
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  role: "assistant",
                  content: '{"action":"","speech":"No. The shrine law forbids it."}'
                }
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
      );
    vi.stubGlobal("fetch", fetchMock);

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "openai-compatible",
        baseUrl: "https://gateway.example/v1",
        model: "gpt-test",
        apiKey: "secret",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/cards/harbor-ledger-law",
      payload: {
        id: "harbor-ledger-law",
        type: "rule",
        title: "Harbor Ledger Law",
        summary: "Unsealed ledgers are forbidden from leaving the shrine vault.",
        tags: ["ledger", "law", "shrine"],
        status: "stable",
        fields: {},
        references: [],
        source: {
          kind: "user",
          created_at: "2026-04-18T00:00:00.000Z"
        }
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: {
        ...buildCharacter(),
        knowledge_bindings: [
          {
            card_id: "harbor-ledger-law",
            scope: "common-sense",
            label: "Port law",
            note: "Lin judges ledger movement by this rule first."
          }
        ]
      }
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        speech: "Can the unsealed ledger leave the shrine?"
      }
    });

    expect(response.statusCode).toBe(200);
    const body = response.json() as {
      debug: {
        tool_policy: {
          active_groups: string[];
          decisions: Array<{ tool_name: string; allowed: boolean; reasons: string[] }>;
        };
        judgment_calls: Array<{ tool_name: string; status: string; reason: string }>;
      };
    };

    expect(body.debug.tool_policy.active_groups).toContain("normative");
    expect(body.debug.tool_policy.decisions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "relationship-judgment",
          allowed: false,
          reasons: expect.arrayContaining([
            expect.stringContaining("does not show enough social signals")
          ])
        })
      ])
    );
    expect(body.debug.judgment_calls).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tool_name: "relationship-judgment",
          status: "skipped",
          reason: expect.stringContaining("does not show enough social signals")
        }),
        expect.objectContaining({
          tool_name: "world-rules",
          status: "executed"
        })
      ])
    );

    await app.close();
  });

  it("creates, lists, reads, and deletes dialogue memories with metadata cleanup", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-roleplay-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/settings",
      payload: {
        provider: "fake",
        baseUrl: "https://fake.local/v1",
        model: "fake-model",
        apiKey: "fake-key",
        preset: "custom"
      }
    });

    await app.inject({
      method: "PUT",
      url: "/api/worlds/glass-harbor/characters/lin-warden",
      payload: buildCharacter()
    });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues",
      payload: {
        metadata: {
          title: "Shrine Night",
          scene: "Shrine vault with Captain Sera",
          time_label: "Midnight",
          participants: "@Captain Sera",
          story_direction: "Follow clues from the shrine toward the dragon ridge.",
          auto_turn_limit: 5,
          references: [
            {
              entity_id: "captain-sera",
              kind: "character",
              name: "Captain Sera",
              field: "participants"
            }
          ]
        }
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const createdDialogue = createResponse.json() as {
      id: string;
      metadata: {
        title: string;
        scene: string;
        story_direction: string;
        auto_turn_limit: number;
        references: Array<{ entity_id: string; field: string }>;
      };
      messages: unknown[];
      reactive_state?: {
        auto_turn_budget: { max_turns: number; remaining_turns: number };
      };
    };

    expect(createdDialogue.metadata.title).toBe("Shrine Night");
    expect(createdDialogue.metadata.story_direction).toBe(
      "Follow clues from the shrine toward the dragon ridge."
    );
    expect(createdDialogue.metadata.auto_turn_limit).toBe(5);
    expect(createdDialogue.reactive_state?.auto_turn_budget.max_turns).toBe(5);
    expect(createdDialogue.reactive_state?.auto_turn_budget.remaining_turns).toBe(5);
    expect(createdDialogue.metadata.references).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entity_id: "captain-sera",
          field: "participants"
        })
      ])
    );
    expect(createdDialogue.messages).toEqual([]);

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues"
    });

    expect(listResponse.statusCode).toBe(200);
    const listedDialogues = listResponse.json() as Array<{
      id: string;
      title: string;
      participants: string;
      message_count: number;
    }>;
    expect(listedDialogues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: createdDialogue.id,
          title: "Shrine Night",
          participants: "@Captain Sera",
          message_count: 0
        })
      ])
    );

    const filteredListResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues?limit=1&query=Shrine"
    });

    expect(filteredListResponse.statusCode).toBe(200);
    expect(filteredListResponse.json()).toHaveLength(1);

    const getResponse = await app.inject({
      method: "GET",
      url: `/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues/${createdDialogue.id}`
    });

    expect(getResponse.statusCode).toBe(200);
    const loadedDialogue = getResponse.json() as {
      id: string;
      metadata: {
        title: string;
        participants: string;
        story_direction: string;
        auto_turn_limit: number;
      };
    };
    expect(loadedDialogue.id).toBe(createdDialogue.id);
    expect(loadedDialogue.metadata.participants).toBe("@Captain Sera");
    expect(loadedDialogue.metadata.story_direction).toBe(
      "Follow clues from the shrine toward the dragon ridge."
    );
    expect(loadedDialogue.metadata.auto_turn_limit).toBe(5);

    const replyResponse = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/reply",
      payload: {
        session_id: createdDialogue.id,
        action: "Moves closer to the ledger case.",
        speech: "Captain Sera, does the tide cover our trail?"
      }
    });

    expect(replyResponse.statusCode).toBe(200);
    const replyBody = replyResponse.json() as {
      reactive_state?: {
        auto_turn_budget: { max_turns: number; remaining_turns: number };
      };
      debug: {
        memory_query: { text: string; tags: string[] };
        reactive_trace?: {
          scene_state?: {
            active_goal_ids: string[];
          };
        };
      };
    };
    expect(replyBody.reactive_state?.auto_turn_budget.max_turns).toBe(5);
    expect(replyBody.reactive_state?.auto_turn_budget.remaining_turns).toBe(4);
    expect(replyBody.debug.memory_query.text).toContain("dragon ridge");
    expect(replyBody.debug.memory_query.tags).toEqual(
      expect.arrayContaining(["dragon", "ridge"])
    );
    expect(replyBody.debug.reactive_trace?.scene_state?.active_goal_ids).toEqual(
      expect.arrayContaining([expect.stringContaining("reactive-direction-")])
    );

    const debugDir = join(
      dataRoot,
      "glass-harbor",
      "_companion",
      "characters",
      "lin-warden",
      "debug",
      createdDialogue.id
    );
    const debugFiles = await readdir(debugDir);
    expect(debugFiles.length).toBeGreaterThan(0);

    const memoriesPath = join(
      dataRoot,
      "glass-harbor",
      "_companion",
      "characters",
      "lin-warden",
      "memories.json"
    );
    const dialogueIndexPath = join(
      dataRoot,
      "glass-harbor",
      "_companion",
      "characters",
      "lin-warden",
      "dialogue-index.json"
    );
    const dialogueIndexBeforeDelete = JSON.parse(
      await readFile(dialogueIndexPath, "utf-8")
    ) as Array<{ id: string }>;
    expect(dialogueIndexBeforeDelete).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: createdDialogue.id })])
    );
    const beforeDeleteMemories = JSON.parse(await readFile(memoriesPath, "utf-8")) as Array<{
      session_id?: string;
    }>;
    expect(beforeDeleteMemories.some((memory) => memory.session_id === createdDialogue.id)).toBe(true);

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues/${createdDialogue.id}`
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({
      deleted_id: createdDialogue.id
    });

    const afterDeleteGet = await app.inject({
      method: "GET",
      url: `/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues/${createdDialogue.id}`
    });
    expect(afterDeleteGet.statusCode).toBe(404);

    const afterDeleteList = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/characters/lin-warden/roleplay/dialogues"
    });
    expect(afterDeleteList.statusCode).toBe(200);
    expect(afterDeleteList.json()).toEqual([]);

    await expect(readdir(debugDir)).rejects.toMatchObject({ code: "ENOENT" });

    const afterDeleteMemories = JSON.parse(await readFile(memoriesPath, "utf-8")) as Array<{
      session_id?: string;
    }>;
    expect(afterDeleteMemories.some((memory) => memory.session_id === createdDialogue.id)).toBe(false);
    const dialogueIndexAfterDelete = JSON.parse(await readFile(dialogueIndexPath, "utf-8")) as Array<{
      id: string;
    }>;
    expect(dialogueIndexAfterDelete.some((entry) => entry.id === createdDialogue.id)).toBe(false);

    await app.close();
  });
});
