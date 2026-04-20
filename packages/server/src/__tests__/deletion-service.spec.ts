import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createWorld,
  deleteEntity,
  listCharacters,
  saveCard,
  saveCharacter,
  saveCharacterSkill
} from "../index";

describe("deletion service", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("deletes a character skill and removes all matching character skill rows", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-deletion-service-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "",
      default_language: "zh-CN"
    });

    await saveCharacterSkill(world.root_dir, {
      id: "forensics",
      kind: "character-skill",
      name: "Forensics",
      category: "Knowledge",
      description: "",
      prerequisites: "",
      source: "",
      restrictions: "",
      created_at: "2026-04-07T00:00:00.000Z"
    });

    await saveCharacter(world.root_dir, {
      id: "lin",
      kind: "character",
      name: "Lin",
      summary: "",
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
        strength: 0,
        constitution: 0,
        technique: 0,
        intelligence: 0,
        faith: 0,
        charisma: 0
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
      skills: [{ skill_id: "forensics", value: 78, description: "Evidence reading" }],
      created_at: "2026-04-07T00:00:00.000Z"
    });

    const result = await deleteEntity(world.root_dir, {
      kind: "character-skill",
      id: "forensics"
    });

    expect(result.cleaned_skill_rows).toBe(1);
    expect((await listCharacters(world.root_dir))[0]?.skills).toEqual([]);
  });

  it("deletes an entity and removes relationship rows pointing at it", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-deletion-service-"));
    tempDirs.push(dataRoot);

    const world = await createWorld(dataRoot, {
      title: "Glass Harbor",
      summary: "",
      default_language: "zh-CN"
    });

    await saveCard(world.root_dir, {
      id: "harbor-watch",
      type: "faction",
      title: "Harbor Watch",
      summary: "",
      tags: [],
      status: "draft",
      fields: {},
      references: [],
      source: {
        kind: "user",
        created_at: "2026-04-07T00:00:00.000Z"
      }
    });

    await saveCharacter(world.root_dir, {
      id: "lin",
      kind: "character",
      name: "Lin",
      summary: "",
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
      relationships: [
        {
          target_entity_id: "harbor-watch",
          relation_type: "serves",
          attitude: "",
          description: ""
        }
      ],
      attributes: {
        strength: 0,
        constitution: 0,
        technique: 0,
        intelligence: 0,
        faith: 0,
        charisma: 0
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
      created_at: "2026-04-07T00:00:00.000Z"
    });

    const result = await deleteEntity(world.root_dir, {
      kind: "faction",
      id: "harbor-watch"
    });

    expect(result.cleaned_relationship_rows).toBe(1);
    expect((await listCharacters(world.root_dir))[0]?.relationships).toEqual([]);
  });
});
