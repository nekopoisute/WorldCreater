# Content Entity Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current generic world-card content model with dedicated character, character-skill, and AI-skill entities, then use that new foundation to ship a structured character dossier editor, split skill libraries, and safe deletion with reference cleanup.

**Architecture:** Build the refactor in vertical layers. Start by adding dedicated domain schemas and server repositories for the new entities plus a shared entity index and deletion service. Then expose the new API routes, switch the web app to typed entity clients and dedicated character/skill pages, and finish with a migration path that converts old `character` cards into the new character entity without auto-filling missing names.

**Tech Stack:** TypeScript, Zod, Fastify, React 18, React Router 6, Vite, SVG/CSS for radar chart, Vitest

---

## Scope Note

This spec spans multiple subsystems, but they are tightly coupled around the new entity index, deletion rules, and character-skill references. This plan keeps them in one staged document so the engineer can build and verify the shared infrastructure once, then reuse it for the character vertical slice.

## File Map

### Domain

- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

### Server

- Create: `packages/server/src/character-repository.ts`
- Create: `packages/server/src/character-skill-repository.ts`
- Create: `packages/server/src/ai-skill-repository.ts`
- Create: `packages/server/src/entity-index-service.ts`
- Create: `packages/server/src/deletion-service.ts`
- Create: `packages/server/src/__tests__/character-repository.spec.ts`
- Create: `packages/server/src/__tests__/character-skill-repository.spec.ts`
- Create: `packages/server/src/__tests__/ai-skill-repository.spec.ts`
- Create: `packages/server/src/__tests__/entity-index-service.spec.ts`
- Create: `packages/server/src/__tests__/deletion-service.spec.ts`
- Modify: `packages/server/src/index.ts`

### API

- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/routes/characters.ts`
- Create: `apps/api/src/routes/character-skills.ts`
- Create: `apps/api/src/routes/ai-skills.ts`
- Create: `apps/api/src/routes/entities.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

### Web

- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/components/workbench-shell.tsx`
- Modify: `apps/web/src/styles.css`
- Create: `apps/web/src/components/character-profile-editor.tsx`
- Create: `apps/web/src/components/attribute-radar.tsx`
- Create: `apps/web/src/components/relationship-list-editor.tsx`
- Create: `apps/web/src/components/character-skill-table.tsx`
- Create: `apps/web/src/components/entity-select.tsx`
- Create: `apps/web/src/components/entity-delete-button.tsx`
- Create: `apps/web/src/pages/character-page.tsx`
- Create: `apps/web/src/pages/character-skill-library-page.tsx`
- Create: `apps/web/src/pages/character-skill-page.tsx`
- Create: `apps/web/src/pages/ai-skill-library-page.tsx`
- Create: `apps/web/src/pages/ai-skill-page.tsx`
- Modify: `apps/web/src/pages/character-library-page.tsx`
- Modify: `apps/web/src/pages/skill-library-page.tsx`
- Modify: `apps/web/src/__tests__/character-library-page.spec.tsx`
- Modify: `apps/web/src/__tests__/card-page.spec.tsx`
- Modify: `apps/web/src/__tests__/skill-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/character-page.spec.tsx`
- Create: `apps/web/src/__tests__/character-skill-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/character-skill-page.spec.tsx`
- Create: `apps/web/src/__tests__/ai-skill-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/ai-skill-page.spec.tsx`

### Migration

- Create: `apps/api/src/migrate-character-cards.ts`
- Create: `packages/server/src/character-migration.ts`
- Create: `packages/server/src/__tests__/character-migration.spec.ts`

---

### Task 1: Introduce Dedicated Content Entity Schemas

**Files:**
- Modify: `packages/domain/src/schemas.ts`
- Modify: `packages/domain/src/index.ts`
- Modify: `packages/domain/src/__tests__/schemas.spec.ts`

- [ ] **Step 1: Write the failing domain tests**

```ts
it("parses a structured character profile", () => {
  const parsed = characterProfileSchema.parse({
    id: "lin-warden",
    kind: "character",
    name: "Lin",
    summary: "Harbor investigator.",
    status: "draft",
    basics: {
      aliases: ["Warden Lin"],
      gender: "female",
      age: "31",
      identity: "port inspector",
      faction_ids: ["harbor-watch"],
      origin_region_id: "glass-harbor",
      race_or_type: "human"
    },
    appearance: {
      description: "Lean and watchful.",
      body_shape: "slender",
      outfit: "stormcoat",
      signature_items: ["glass badge"],
      habits: "always counts exits"
    },
    personality: {
      traits: ["disciplined", "suspicious"],
      core_desire: "Expose the ledger conspiracy.",
      core_fear: "Becoming complicit.",
      belief: "Truth is owed to the dead.",
      weakness: "Cannot trust allies easily.",
      core_conflict: "Duty to the port versus duty to justice."
    },
    background: {
      history: "Raised in the customs quarter.",
      key_events: ["survived the dock fire"],
      trauma_or_turning_points: ["mentor vanished"],
      current_position_origin: "Inherited the post after the inquiry."
    },
    relationships: [
      {
        target_entity_id: "harbor-watch",
        relation_type: "serves",
        attitude: "loyal but wary",
        description: "Still reports to them while doubting their leadership."
      }
    ],
    attributes: {
      strength: 38,
      technique: 72,
      intelligence: 84,
      faith: 41,
      charisma: 57
    },
    current_state: {
      physical_state: "sleep deprived",
      mental_state: "hypervigilant",
      disability_or_abnormality: "left knee injury",
      current_situation: "tracking missing manifests"
    },
    resources: {
      wealth: "comfortable"
    },
    vitals: {
      hp_current: 11,
      hp_max: 14,
      mp_current: 3,
      mp_max: 5
    },
    skills: [
      {
        skill_id: "forensics",
        value: 78,
        description: "Fast pattern recognition at crime scenes."
      }
    ],
    created_at: "2026-04-07T00:00:00.000Z",
    updated_at: "2026-04-07T00:00:00.000Z"
  });

  expect(parsed.attributes.technique).toBe(72);
});

it("rejects character attributes outside the 0-100 range", () => {
  expect(() =>
    characterProfileSchema.parse({
      id: "bad-range",
      kind: "character",
      name: "Bad Range",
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
        strength: 101,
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
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    })
  ).toThrow();
});
```

- [ ] **Step 2: Run the domain test to verify it fails**

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`  
Expected: FAIL with missing `characterProfileSchema` / `characterSkillSchema` / `entityIndexEntrySchema` exports or range validation failures.

- [ ] **Step 3: Write the minimal schema implementation**

```ts
const scoreSchema = z.number().int().min(0).max(100);

export const entityKindSchema = z.enum([
  "character",
  "region",
  "faction",
  "event",
  "rule",
  "character-skill",
  "ai-skill"
]);

export const characterSkillSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("character-skill"),
  name: z.string().min(1),
  category: z.string().min(1),
  description: z.string().default(""),
  prerequisites: z.string().default(""),
  source: z.string().default(""),
  restrictions: z.string().default(""),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

const characterBasicsSchema = z.object({
  aliases: z.array(z.string()).default([]),
  gender: z.string().default(""),
  age: z.string().default(""),
  identity: z.string().default(""),
  faction_ids: z.array(z.string()).default([]),
  origin_region_id: z.string().nullable(),
  race_or_type: z.string().default("")
});

const characterAppearanceSchema = z.object({
  description: z.string().default(""),
  body_shape: z.string().default(""),
  outfit: z.string().default(""),
  signature_items: z.array(z.string()).default([]),
  habits: z.string().default("")
});

const characterPersonalitySchema = z.object({
  traits: z.array(z.string()).default([]),
  core_desire: z.string().default(""),
  core_fear: z.string().default(""),
  belief: z.string().default(""),
  weakness: z.string().default(""),
  core_conflict: z.string().default("")
});

const characterBackgroundSchema = z.object({
  history: z.string().default(""),
  key_events: z.array(z.string()).default([]),
  trauma_or_turning_points: z.array(z.string()).default([]),
  current_position_origin: z.string().default("")
});

export const characterProfileSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("character"),
  name: z.string(),
  summary: z.string().default(""),
  status: moduleStatusSchema,
  basics: characterBasicsSchema,
  appearance: characterAppearanceSchema,
  personality: characterPersonalitySchema,
  background: characterBackgroundSchema,
  relationships: z.array(
    z.object({
      target_entity_id: z.string().min(1),
      relation_type: z.string().min(1),
      attitude: z.string().default(""),
      description: z.string().default("")
    })
  ).default([]),
  attributes: z.object({
    strength: scoreSchema,
    technique: scoreSchema,
    intelligence: scoreSchema,
    faith: scoreSchema,
    charisma: scoreSchema
  }),
  current_state: z.object({
    physical_state: z.string().default(""),
    mental_state: z.string().default(""),
    disability_or_abnormality: z.string().default(""),
    current_situation: z.string().default("")
  }),
  resources: z.object({
    wealth: z.string().default("")
  }),
  vitals: z.object({
    hp_current: z.number().int().min(0),
    hp_max: z.number().int().min(0),
    mp_current: z.number().int().min(0),
    mp_max: z.number().int().min(0)
  }),
  skills: z.array(
    z.object({
      skill_id: z.string().min(1),
      value: scoreSchema,
      description: z.string().default("")
    })
  ).default([]),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime()
});

export const aiSkillEntitySchema = z.object({
  id: z.string().min(1),
  kind: z.literal("ai-skill"),
  title: z.string().min(1),
  prompt: z.string().min(1),
  output_format: z.enum(["markdown", "json"]),
  updated_at: z.string().datetime()
});

export const entityIndexEntrySchema = z.object({
  id: z.string().min(1),
  kind: entityKindSchema,
  name: z.string().min(1),
  summary: z.string().default(""),
  status: moduleStatusSchema.optional()
});
```

- [ ] **Step 4: Export the new domain types and rerun**

```ts
export {
  aiSkillEntitySchema,
  characterProfileSchema,
  characterSkillSchema,
  entityIndexEntrySchema
} from "./schemas";

export type {
  AiSkillEntity,
  CharacterProfile,
  CharacterSkill,
  EntityIndexEntry
} from "./schemas";
```

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/domain/src/schemas.ts packages/domain/src/index.ts packages/domain/src/__tests__/schemas.spec.ts
git commit -m "feat: add dedicated content entity schemas"
```

### Task 2: Add Character, Skill, and Index Persistence

**Files:**
- Create: `packages/server/src/character-repository.ts`
- Create: `packages/server/src/character-skill-repository.ts`
- Create: `packages/server/src/ai-skill-repository.ts`
- Create: `packages/server/src/entity-index-service.ts`
- Create: `packages/server/src/__tests__/character-repository.spec.ts`
- Create: `packages/server/src/__tests__/character-skill-repository.spec.ts`
- Create: `packages/server/src/__tests__/ai-skill-repository.spec.ts`
- Create: `packages/server/src/__tests__/entity-index-service.spec.ts`
- Modify: `packages/server/src/index.ts`

- [ ] **Step 1: Write the failing repository and index tests**

```ts
it("saves and lists characters from the dedicated characters directory", async () => {
  const project = await createProject(dataRoot, {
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

it("builds a cross-entity index for relationship and skill selectors", async () => {
  const entries = buildEntityIndex([
    { id: "lin", kind: "character", name: "Lin", summary: "Investigator", status: "draft" },
    { id: "forensics", kind: "character-skill", name: "Forensics", summary: "Evidence reading" },
    { id: "expand-card", kind: "ai-skill", name: "Expand Character", summary: "Prompt" }
  ]);

  expect(entries).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "lin", kind: "character" }),
      expect.objectContaining({ id: "forensics", kind: "character-skill" }),
      expect.objectContaining({ id: "expand-card", kind: "ai-skill" })
    ])
  );
});
```

- [ ] **Step 2: Run the server repository tests to verify they fail**

Run: `npm run test --workspace @world/server -- character-repository.spec.ts character-skill-repository.spec.ts ai-skill-repository.spec.ts entity-index-service.spec.ts`  
Expected: FAIL with missing repository files / missing exports.

- [ ] **Step 3: Implement dedicated repositories and index service**

```ts
const CHARACTER_DIRECTORY = "characters";

export async function saveCharacter(
  projectRoot: string,
  input: Omit<CharacterProfile, "updated_at">
): Promise<CharacterProfile> {
  const character = characterProfileSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const filePath = resolve(projectRoot, CHARACTER_DIRECTORY, `${character.id}.json`);
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(character, null, 2));
  return character;
}

export function buildEntityIndex(input: EntityIndexEntry[]): EntityIndexEntry[] {
  return [...input].sort((left, right) =>
    left.name.localeCompare(right.name, "en")
  );
}
```

- [ ] **Step 4: Export the repositories and rerun**

```ts
export * from "./character-repository";
export * from "./character-skill-repository";
export * from "./ai-skill-repository";
export * from "./entity-index-service";
```

Run: `npm run test --workspace @world/server -- character-repository.spec.ts character-skill-repository.spec.ts ai-skill-repository.spec.ts entity-index-service.spec.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/character-repository.ts packages/server/src/character-skill-repository.ts packages/server/src/ai-skill-repository.ts packages/server/src/entity-index-service.ts packages/server/src/index.ts packages/server/src/__tests__/character-repository.spec.ts packages/server/src/__tests__/character-skill-repository.spec.ts packages/server/src/__tests__/ai-skill-repository.spec.ts packages/server/src/__tests__/entity-index-service.spec.ts
git commit -m "feat: add dedicated content repositories"
```

### Task 3: Implement Safe Deletion and Reference Cleanup

**Files:**
- Create: `packages/server/src/deletion-service.ts`
- Create: `packages/server/src/__tests__/deletion-service.spec.ts`
- Modify: `packages/server/src/index.ts`

- [ ] **Step 1: Write the failing deletion tests**

```ts
it("deletes a character skill and removes all matching character skill rows", async () => {
  await saveCharacterSkill(project.root_dir, {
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

  await saveCharacter(project.root_dir, {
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

  const result = await deleteEntity(project.root_dir, {
    kind: "character-skill",
    id: "forensics"
  });

  expect(result.cleaned_skill_rows).toBe(1);
  expect((await listCharacters(project.root_dir))[0].skills).toEqual([]);
});

it("deletes an entity and removes relationship rows pointing at it", async () => {
  const result = await deleteEntity(project.root_dir, {
    kind: "faction",
    id: "harbor-watch"
  });

  expect(result.cleaned_relationship_rows).toBe(1);
});
```

- [ ] **Step 2: Run the deletion test to verify it fails**

Run: `npm run test --workspace @world/server -- deletion-service.spec.ts`  
Expected: FAIL with missing `deleteEntity` service or cleanup counts.

- [ ] **Step 3: Implement the deletion service**

```ts
export type DeleteEntityInput = {
  kind: EntityIndexEntry["kind"];
  id: string;
};

export type DeleteEntityResult = {
  deleted_id: string;
  deleted_kind: EntityIndexEntry["kind"];
  cleaned_relationship_rows: number;
  cleaned_skill_rows: number;
};

export async function deleteEntity(
  projectRoot: string,
  input: DeleteEntityInput
): Promise<DeleteEntityResult> {
  if (input.kind === "character-skill") {
    await deleteCharacterSkill(projectRoot, input.id);
  } else if (input.kind === "ai-skill") {
    await deleteAiSkill(projectRoot, input.id);
  } else {
    await deleteIndexedEntity(projectRoot, input);
  }

  const characters = await listCharacters(projectRoot);
  let cleanedRelationshipRows = 0;
  let cleanedSkillRows = 0;

  for (const character of characters) {
    const nextRelationships = character.relationships.filter((row) => {
      const keep = row.target_entity_id !== input.id;
      if (!keep) cleanedRelationshipRows += 1;
      return keep;
    });

    const nextSkills = character.skills.filter((row) => {
      const keep = !(input.kind === "character-skill" && row.skill_id === input.id);
      if (!keep) cleanedSkillRows += 1;
      return keep;
    });

    if (
      nextRelationships.length !== character.relationships.length ||
      nextSkills.length !== character.skills.length
    ) {
      await saveCharacter(projectRoot, {
        ...character,
        relationships: nextRelationships,
        skills: nextSkills
      });
    }
  }

  return {
    deleted_id: input.id,
    deleted_kind: input.kind,
    cleaned_relationship_rows: cleanedRelationshipRows,
    cleaned_skill_rows: cleanedSkillRows
  };
}
```

- [ ] **Step 4: Rerun the deletion tests**

Run: `npm run test --workspace @world/server -- deletion-service.spec.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/deletion-service.ts packages/server/src/index.ts packages/server/src/__tests__/deletion-service.spec.ts
git commit -m "feat: add content deletion service"
```

### Task 4: Expose the New Entity API Surface

**Files:**
- Modify: `apps/api/src/app.ts`
- Create: `apps/api/src/routes/characters.ts`
- Create: `apps/api/src/routes/character-skills.ts`
- Create: `apps/api/src/routes/ai-skills.ts`
- Create: `apps/api/src/routes/entities.ts`
- Modify: `apps/api/src/__tests__/app.spec.ts`

- [ ] **Step 1: Write the failing API tests**

```ts
it("creates and loads a structured character profile", async () => {
  const app = buildApp(config);

  const createResponse = await app.inject({
    method: "PUT",
    url: "/api/worlds/glass-harbor/characters/lin-warden",
    payload: {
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
        strength: 20,
        technique: 20,
        intelligence: 20,
        faith: 20,
        charisma: 20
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
    }
  });

  expect(createResponse.statusCode).toBe(200);

  const listResponse = await app.inject({
    method: "GET",
    url: "/api/worlds/glass-harbor/characters"
  });

  expect(JSON.parse(listResponse.body)).toEqual(
    expect.arrayContaining([expect.objectContaining({ name: "Lin" })])
  );
});

it("deletes a character skill and reports cleanup counts", async () => {
  const response = await app.inject({
    method: "DELETE",
    url: "/api/worlds/glass-harbor/entities/character-skill/forensics"
  });

  expect(response.statusCode).toBe(200);
  expect(JSON.parse(response.body)).toEqual(
    expect.objectContaining({ cleaned_skill_rows: expect.any(Number) })
  );
});
```

- [ ] **Step 2: Run the API test to verify it fails**

Run: `npm run test --workspace @world/api -- app.spec.ts`  
Expected: FAIL with missing routes or wrong response shape.

- [ ] **Step 3: Implement the character, skill, and entity routes**

```ts
app.get("/api/worlds/:worldId/characters", async (request, reply) => {
  const world = await getWorld(config.data_root, request.params.worldId);
  if (!world) return reply.code(404).send({ message: "World not found." });
  return listCharacters(world.root_dir);
});

app.put("/api/worlds/:worldId/characters/:characterId", async (request, reply) => {
  const world = await getWorld(config.data_root, request.params.worldId);
  if (!world) return reply.code(404).send({ message: "World not found." });
  const saved = await saveCharacter(world.root_dir, {
    ...request.body,
    id: request.params.characterId
  });
  return reply.code(200).send(saved);
});

app.delete("/api/worlds/:worldId/entities/:kind/:entityId", async (request, reply) => {
  const world = await getWorld(config.data_root, request.params.worldId);
  if (!world) return reply.code(404).send({ message: "World not found." });
  return deleteEntity(world.root_dir, {
    kind: request.params.kind,
    id: request.params.entityId
  });
});
```

- [ ] **Step 4: Register the routes and rerun**

```ts
registerCharacterRoutes(app, config);
registerCharacterSkillRoutes(app, config);
registerAiSkillRoutes(app, config);
registerEntityRoutes(app, config);
```

Run: `npm run test --workspace @world/api -- app.spec.ts`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/app.ts apps/api/src/routes/characters.ts apps/api/src/routes/character-skills.ts apps/api/src/routes/ai-skills.ts apps/api/src/routes/entities.ts apps/api/src/__tests__/app.spec.ts
git commit -m "feat: add content entity api routes"
```

### Task 5: Split the Web Client and Navigation for Dedicated Skill Libraries

**Files:**
- Modify: `apps/web/src/lib/api-client.ts`
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/components/workbench-shell.tsx`
- Modify: `apps/web/src/pages/skill-library-page.tsx`
- Create: `apps/web/src/pages/character-skill-library-page.tsx`
- Create: `apps/web/src/pages/character-skill-page.tsx`
- Create: `apps/web/src/pages/ai-skill-library-page.tsx`
- Create: `apps/web/src/pages/ai-skill-page.tsx`
- Modify: `apps/web/src/__tests__/skill-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/character-skill-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/character-skill-page.spec.tsx`
- Create: `apps/web/src/__tests__/ai-skill-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/ai-skill-page.spec.tsx`

- [ ] **Step 1: Write the failing web tests for split libraries**

```tsx
it("routes the workbench to separate character skill and AI skill pages", async () => {
  const api = {
    listCharacterSkills: vi.fn().mockResolvedValue([]),
    listAiSkills: vi.fn().mockResolvedValue([])
  };

  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/character-skills"]}>
      <Routes>
        <Route
          path="/worlds/:worldId/character-skills"
          element={<CharacterSkillLibraryPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "人物技能库" })).toBeTruthy();
});

it("keeps AI skills on a dedicated page", async () => {
  const api = {
    listAiSkills: vi.fn().mockResolvedValue([
      {
        id: "expand-card",
        kind: "ai-skill",
        title: "Expand Character",
        prompt: "Expand this card.",
        output_format: "markdown",
        updated_at: "2026-04-07T00:00:00.000Z"
      }
    ])
  };

  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/ai-skills"]}>
      <Routes>
        <Route
          path="/worlds/:worldId/ai-skills"
          element={<AiSkillLibraryPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByText("Expand Character")).toBeTruthy();
});
```

- [ ] **Step 2: Run the split-library tests to verify they fail**

Run: `npm run test --workspace @world/web -- character-skill-library-page.spec.tsx ai-skill-library-page.spec.tsx skill-library-page.spec.tsx`  
Expected: FAIL with missing pages, missing client methods, or old `/skills` route assumptions.

- [ ] **Step 3: Add the new API client methods and routes**

```ts
export type CharacterSkillRecord = {
  id: string;
  kind: "character-skill";
  name: string;
  category: string;
  description: string;
  prerequisites: string;
  source: string;
  restrictions: string;
  created_at: string;
  updated_at?: string;
};

export type AiSkillRecord = {
  id: string;
  kind: "ai-skill";
  title: string;
  prompt: string;
  output_format: "markdown" | "json";
  updated_at: string;
};

async listCharacterSkills(worldId) {
  const response = await fetch(`${baseUrl}/api/worlds/${worldId}/character-skills`);
  return readJson<CharacterSkillRecord[]>(response);
}

async listAiSkills(worldId) {
  const response = await fetch(`${baseUrl}/api/worlds/${worldId}/ai-skills`);
  return readJson<AiSkillRecord[]>(response);
}
```

```tsx
<Route
  path="/worlds/:worldId/character-skills"
  element={<CharacterSkillLibraryPage api={api} />}
/>
<Route
  path="/worlds/:worldId/character-skills/:skillId"
  element={<CharacterSkillPage api={api} />}
/>
<Route
  path="/worlds/:worldId/ai-skills"
  element={<AiSkillLibraryPage api={api} />}
/>
<Route
  path="/worlds/:worldId/ai-skills/:skillId"
  element={<AiSkillPage api={api} />}
/>
```

- [ ] **Step 4: Update navigation labels and rerun**

```ts
["character-skills", "人物技能库"],
["ai-skills", "AI技能库"],
```

Run: `npm run test --workspace @world/web -- character-skill-library-page.spec.tsx ai-skill-library-page.spec.tsx skill-library-page.spec.tsx`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/lib/api-client.ts apps/web/src/app.tsx apps/web/src/components/workbench-shell.tsx apps/web/src/pages/skill-library-page.tsx apps/web/src/pages/character-skill-library-page.tsx apps/web/src/pages/character-skill-page.tsx apps/web/src/pages/ai-skill-library-page.tsx apps/web/src/pages/ai-skill-page.tsx apps/web/src/__tests__/skill-library-page.spec.tsx apps/web/src/__tests__/character-skill-library-page.spec.tsx apps/web/src/__tests__/character-skill-page.spec.tsx apps/web/src/__tests__/ai-skill-library-page.spec.tsx apps/web/src/__tests__/ai-skill-page.spec.tsx
git commit -m "feat: split character skills from ai skills"
```

### Task 6: Ship the Structured Character Dossier Page

**Files:**
- Create: `apps/web/src/components/character-profile-editor.tsx`
- Create: `apps/web/src/components/attribute-radar.tsx`
- Create: `apps/web/src/components/relationship-list-editor.tsx`
- Create: `apps/web/src/components/character-skill-table.tsx`
- Create: `apps/web/src/components/entity-select.tsx`
- Create: `apps/web/src/components/entity-delete-button.tsx`
- Create: `apps/web/src/pages/character-page.tsx`
- Modify: `apps/web/src/pages/character-library-page.tsx`
- Modify: `apps/web/src/app.tsx`
- Modify: `apps/web/src/styles.css`
- Modify: `apps/web/src/__tests__/character-library-page.spec.tsx`
- Create: `apps/web/src/__tests__/character-page.spec.tsx`
- Modify: `apps/web/src/__tests__/card-page.spec.tsx`

- [ ] **Step 1: Write the failing character-page tests**

```tsx
it("renders the character name as the page title instead of the legacy title field", async () => {
  const api = {
    getCharacter: vi.fn().mockResolvedValue({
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
        strength: 40,
        technique: 70,
        intelligence: 85,
        faith: 35,
        charisma: 55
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
      created_at: "2026-04-07T00:00:00.000Z",
      updated_at: "2026-04-07T00:00:00.000Z"
    }),
    listEntities: vi.fn().mockResolvedValue([]),
    listCharacterSkills: vi.fn().mockResolvedValue([]),
    saveCharacter: vi.fn().mockResolvedValue(undefined),
    deleteEntity: vi.fn().mockResolvedValue({
      deleted_id: "lin-warden",
      deleted_kind: "character",
      cleaned_relationship_rows: 0,
      cleaned_skill_rows: 0
    })
  };

  render(
    <MemoryRouter initialEntries={["/worlds/glass-harbor/characters/lin-warden"]}>
      <Routes>
        <Route
          path="/worlds/:worldId/characters/:characterId"
          element={<CharacterPage api={api as never} />}
        />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole("heading", { name: "Lin" })).toBeTruthy();
  expect(screen.queryByLabelText("Title")).toBeNull();
});

it("shows a read-only radar chart and writes structured sections", async () => {
  expect(await screen.findByText("基础信息")).toBeTruthy();
  expect(screen.getByLabelText("力量")).toHaveValue(40);
  expect(screen.getByTestId("attribute-radar")).toBeTruthy();
  expect(screen.queryByText("drag to edit")).toBeNull();
});
```

- [ ] **Step 2: Run the character-page tests to verify they fail**

Run: `npm run test --workspace @world/web -- character-page.spec.tsx character-library-page.spec.tsx card-page.spec.tsx`  
Expected: FAIL with missing `CharacterPage`, old `CardPage` assumptions, or `Title` field still present.

- [ ] **Step 3: Implement the dedicated character editor and page**

```tsx
export function CharacterProfileEditor({
  character,
  entityOptions,
  skillOptions,
  onChange,
  onSave
}: {
  character: CharacterProfileRecord;
  entityOptions: EntityIndexEntryRecord[];
  skillOptions: CharacterSkillRecord[];
  onChange(next: CharacterProfileRecord): void;
  onSave(next: CharacterProfileRecord): Promise<void>;
}) {
  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">人物档案</p>
          <h2>{character.name || "未命名人物"}</h2>
        </div>
        <button className="wb-button" onClick={() => void onSave(character)} type="button">
          Save Character
        </button>
      </div>

      <div className="character-layout">
        <section>
          <h3>基础信息</h3>
          <label className="wb-field">
            <span>姓名</span>
            <input
              value={character.name}
              onChange={(event) => onChange({ ...character, name: event.target.value })}
            />
          </label>
        </section>
        <section>
          <h3>属性值</h3>
          <AttributeRadar attributes={character.attributes} />
        </section>
      </div>
    </section>
  );
}
```

```tsx
<Route
  path="/worlds/:worldId/characters/:characterId"
  element={<CharacterPage api={api} />}
/>
```

- [ ] **Step 4: Replace the old character card route and rerun**

```tsx
<button
  className="wb-button"
  onClick={() => navigate(`/worlds/${worldId}/characters/${nextCharacter.id}`)}
  type="button"
>
  Create Character Card
</button>
```

Run: `npm run test --workspace @world/web -- character-page.spec.tsx character-library-page.spec.tsx card-page.spec.tsx`  
Expected: PASS, with the legacy card-page character test either removed or narrowed to non-character cards.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/character-profile-editor.tsx apps/web/src/components/attribute-radar.tsx apps/web/src/components/relationship-list-editor.tsx apps/web/src/components/character-skill-table.tsx apps/web/src/components/entity-select.tsx apps/web/src/components/entity-delete-button.tsx apps/web/src/pages/character-page.tsx apps/web/src/pages/character-library-page.tsx apps/web/src/app.tsx apps/web/src/styles.css apps/web/src/__tests__/character-page.spec.tsx apps/web/src/__tests__/character-library-page.spec.tsx apps/web/src/__tests__/card-page.spec.tsx
git commit -m "feat: add structured character dossier editor"
```

### Task 7: Add the Migration Path and Final Verification

**Files:**
- Create: `packages/server/src/character-migration.ts`
- Create: `packages/server/src/__tests__/character-migration.spec.ts`
- Create: `apps/api/src/migrate-character-cards.ts`

- [ ] **Step 1: Write the failing migration test**

```ts
it("converts legacy character cards without auto-filling missing names", async () => {
  const migrated = migrateCharacterCard({
    id: "legacy-lin",
    type: "character",
    title: "Legacy Lin",
    summary: "Old card",
    tags: [],
    status: "draft",
    fields: {},
    references: [],
    updated_at: "2026-04-07T00:00:00.000Z",
    source: {
      kind: "user",
      created_at: "2026-04-07T00:00:00.000Z"
    }
  });

  expect(migrated.name).toBe("");
  expect(migrated.summary).toBe("Old card");
});
```

- [ ] **Step 2: Run the migration test to verify it fails**

Run: `npm run test --workspace @world/server -- character-migration.spec.ts`  
Expected: FAIL with missing migration helper or `name` incorrectly copied from `title`.

- [ ] **Step 3: Implement the migration helper and script**

```ts
export function migrateCharacterCard(card: WorldCard): CharacterProfile {
  return characterProfileSchema.parse({
    id: card.id,
    kind: "character",
    name: "",
    summary: card.summary,
    status: card.status,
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
      hp_current: 0,
      hp_max: 0,
      mp_current: 0,
      mp_max: 0
    },
    skills: [],
    created_at: card.source.created_at,
    updated_at: card.updated_at
  });
}
```

```ts
for (const card of await listCards(world.root_dir)) {
  if (card.type !== "character") continue;
  await saveCharacter(world.root_dir, migrateCharacterCard(card));
}
```

- [ ] **Step 4: Run the migration test and full targeted verification**

Run: `npm run test --workspace @world/server -- character-migration.spec.ts`  
Expected: PASS

Run: `npm run test --workspace @world/domain -- schemas.spec.ts`  
Expected: PASS

Run: `npm run test --workspace @world/server -- character-repository.spec.ts character-skill-repository.spec.ts ai-skill-repository.spec.ts entity-index-service.spec.ts deletion-service.spec.ts character-migration.spec.ts`  
Expected: PASS

Run: `npm run test --workspace @world/api -- app.spec.ts`  
Expected: PASS

Run: `npm run test --workspace @world/web -- character-library-page.spec.tsx character-page.spec.tsx character-skill-library-page.spec.tsx character-skill-page.spec.tsx ai-skill-library-page.spec.tsx ai-skill-page.spec.tsx world-dashboard-page.spec.tsx`  
Expected: PASS

Run: `npm run typecheck --workspace @world/domain`  
Expected: PASS

Run: `npm run typecheck --workspace @world/server`  
Expected: PASS

Run: `npm run typecheck --workspace @world/api`  
Expected: PASS

Run: `npm run typecheck --workspace @world/web`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add packages/server/src/character-migration.ts packages/server/src/__tests__/character-migration.spec.ts apps/api/src/migrate-character-cards.ts
git commit -m "feat: add character migration path"
```

## Self-Review

### Spec Coverage

- Dedicated entity model: covered by Task 1 and Task 2
- Character dossier structure and `name` as primary display field: covered by Task 1 and Task 6
- Character skill library and AI skill library split: covered by Task 5
- Skill category sourced from skill entity only: covered by Task 1 and Task 6
- Relationship rows referencing any entity: covered by Task 1 and Task 6
- Deletion and reference cleanup: covered by Task 3 and Task 4
- No automatic `title -> name` fallback during migration: covered by Task 7

### Placeholder Scan

- No `TODO`, `TBD`, or “handle appropriately” placeholders remain
- Every task includes exact files, code snippets, and verification commands
- Every task ends with an explicit commit step

### Type Consistency

- Character skill rows use `skill_id`, not embedded skill names
- Relationship rows use `target_entity_id` consistently
- Character primary field is `name` throughout, not `title`
- Skill categories come from `CharacterSkill.category` in all web and server tasks
