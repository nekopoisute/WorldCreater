import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createWorld, listCharacters, saveCard, saveCharacter } from "../index";

describe("character repository", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("saves and lists characters from the dedicated characters directory", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-character-repository-"));
    tempDirs.push(dataRoot);

    const project = await createWorld(dataRoot, {
      title: "Skyfall",
      summary: "",
      default_language: "zh-CN"
    });

    await saveCharacter(project.root_dir, {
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
      created_at: "2026-04-07T00:00:00.000Z"
    });

    const characters = await listCharacters(project.root_dir);
    expect(characters.map((entry) => entry.name)).toEqual(["Lin"]);
  });

  it("includes legacy character cards in the character listing", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-character-repository-"));
    tempDirs.push(dataRoot);

    const project = await createWorld(dataRoot, {
      title: "Skyfall",
      summary: "",
      default_language: "zh-CN"
    });

    await saveCard(project.root_dir, {
      id: "legacy-lin",
      type: "character",
      title: "Legacy Lin",
      summary: "Old card",
      tags: [],
      status: "draft",
      fields: {
        basics: {
          name: "Lin Warden"
        }
      },
      references: [],
      source: {
        kind: "user",
        created_at: "2026-04-07T00:00:00.000Z"
      }
    });

    const characters = await listCharacters(project.root_dir);

    expect(characters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "legacy-lin",
          name: "Lin Warden"
        })
      ])
    );
  });
});
