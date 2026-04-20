import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  dimensionRecordSchema,
  dimensionNoteSchema,
  getDimensionTemplate,
  worldManifestSchema,
  type DimensionRecord,
  type DimensionNote
} from "@world/domain";
import { calculateDimensionReview } from "./dimension-progress";

type SaveDimensionNoteInput = Omit<DimensionNote, "updated_at">;
type RecordSource = "canonical" | "legacy";
type LoadedDimensionRecord = {
  record: DimensionRecord;
  source: RecordSource;
};

type SaveDimensionRecordInput = Omit<
  DimensionRecord,
  "dimension_id" | "review" | "llm_workspace" | "updated_at"
> & {
  dimension_id: string;
  review?: DimensionRecord["review"];
  llm_workspace?: DimensionRecord["llm_workspace"];
};

function getWorldManifestPath(worldRoot: string): string {
  return join(worldRoot, "world.json");
}

async function touchWorldManifest(worldRoot: string, updatedAt: string): Promise<void> {
  const manifestPath = getWorldManifestPath(worldRoot);
  const raw = await readFile(manifestPath, "utf-8");
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  worldManifestSchema.parse(parsed);

  await writeFile(
    manifestPath,
    JSON.stringify({ ...parsed, updated_at: updatedAt }, null, 2)
  );
}

export async function saveDimensionNote(
  worldRoot: string,
  input: SaveDimensionNoteInput
): Promise<DimensionNote> {
  const record = await saveDimensionRecord(
    worldRoot,
    migrateLegacyNote(
      dimensionNoteSchema.parse({
        ...input,
        updated_at: new Date().toISOString()
      })
    )
  );

  return toDimensionNote(record);
}

export async function listDimensionNotes(worldRoot: string): Promise<DimensionNote[]> {
  return (await listDimensionRecords(worldRoot)).map(toDimensionNote);
}

export async function saveDimensionRecord(
  worldRoot: string,
  input: SaveDimensionRecordInput
): Promise<DimensionRecord> {
  const dimension_id = normalizeDimensionId(input.dimension_id);
  const review = calculateDimensionReview({
    sections: input.sections ?? [],
    evidence: input.evidence ?? [],
    summary: input.summary ?? ""
  });
  const record = dimensionRecordSchema.parse({
    ...input,
    dimension_id,
    review,
    llm_workspace: input.llm_workspace ?? {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: []
    },
    updated_at: new Date().toISOString()
  });
  const recordPath = join(worldRoot, "dimensions", `${record.dimension_id}.json`);

  await writeFile(recordPath, JSON.stringify(record, null, 2));
  await touchWorldManifest(worldRoot, record.updated_at);

  return record;
}

export async function getDimensionRecord(
  worldRoot: string,
  dimensionId: string
): Promise<DimensionRecord | null> {
  const template = getDimensionTemplate(dimensionId);

  if (!template) {
    return null;
  }

  const candidateIds = [
    template.id,
    ...template.legacyIds,
    dimensionId
  ].filter((candidate, index, candidates) => candidates.indexOf(candidate) === index);

  for (const candidateId of candidateIds) {
    const loaded = await readDimensionRecordFile(
      join(worldRoot, "dimensions", `${candidateId}.json`)
    );

    if (loaded?.record.dimension_id === template.id) {
      return loaded.record;
    }
  }

  return null;
}

export async function listDimensionRecords(
  worldRoot: string
): Promise<DimensionRecord[]> {
  const recordsByDimension = new Map<string, LoadedDimensionRecord>();
  let files: string[];

  try {
    files = await readdir(join(worldRoot, "dimensions"));
  } catch {
    return [];
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    const loaded = await readDimensionRecordFile(
      join(worldRoot, "dimensions", file)
    );

    if (!loaded) {
      continue;
    }

    const existing = recordsByDimension.get(loaded.record.dimension_id);
    if (!existing || shouldReplaceDimensionRecord(existing, loaded)) {
      recordsByDimension.set(loaded.record.dimension_id, loaded);
    }
  }

  const records = Array.from(recordsByDimension.values(), ({ record }) => record);
  records.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return records;
}

async function readDimensionRecordFile(path: string): Promise<LoadedDimensionRecord | null> {
  try {
    const raw = await readFile(path, "utf-8");
    const parsed = JSON.parse(raw);
    const recordResult = dimensionRecordSchema.safeParse(parsed);

    if (recordResult.success) {
      return {
        record: recordResult.data,
        source: "canonical"
      };
    }

    if (hasLayeredDimensionKeys(parsed)) {
      return null;
    }

    if (!hasLegacyDimensionNoteKeys(parsed)) {
      return null;
    }

    const noteResult = dimensionNoteSchema.safeParse(parsed);

    if (noteResult.success) {
      return {
        record: migrateLegacyNote(noteResult.data),
        source: "legacy"
      };
    }
  } catch {
    // Ignore missing or invalid dimension files.
  }

  return null;
}

function shouldReplaceDimensionRecord(
  existing: LoadedDimensionRecord,
  incoming: LoadedDimensionRecord
): boolean {
  if (existing.source !== incoming.source) {
    return incoming.source === "canonical";
  }

  return Date.parse(incoming.record.updated_at) > Date.parse(existing.record.updated_at);
}

function hasLayeredDimensionKeys(value: unknown): boolean {
  if (!isObject(value)) {
    return false;
  }

  return [
    "structure",
    "essay",
    "evidence",
    "review",
    "llm_workspace"
  ].some((key) => key in value);
}

function hasLegacyDimensionNoteKeys(value: unknown): boolean {
  if (!isObject(value)) {
    return false;
  }

  return "linked_card_ids" in value || "unresolved_questions" in value;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function migrateLegacyNote(note: DimensionNote): DimensionRecord {
  const dimension_id = normalizeDimensionId(note.dimension_id);
  const structure = {
    thesis: "",
    current_conclusion: "",
    preconditions: [],
    carriers: [],
    main_tensions: [],
    failure_effects: [],
    affects: [],
    depends_on: [],
    open_points: note.unresolved_questions
  };
  const essay = {
    definition: "",
    operation: "",
    exceptions: "",
    typical_scenes: "",
    misreading: "",
    narrative_value: ""
  };
  const evidence = note.linked_card_ids.map((cardId, index) => ({
    id: `${dimension_id}-direct-${index}`,
    group_id: "direct" as const,
    entity_id: cardId,
    entity_kind: "rule" as const,
    note: ""
  }));

  return dimensionRecordSchema.parse({
    dimension_id,
    title: note.title,
    summary: note.summary,
    structure,
    essay,
    evidence,
    review: calculateDimensionReview({ sections: [], evidence, summary: note.summary }),
    llm_workspace: {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: []
    },
    updated_at: note.updated_at
  });
}

function normalizeDimensionId(dimensionId: string): DimensionRecord["dimension_id"] {
  const template = getDimensionTemplate(dimensionId);

  if (!template) {
    throw new Error(`Unknown dimension id: ${dimensionId}`);
  }

  return template.id;
}

function toDimensionNote(record: DimensionRecord): DimensionNote {
  return dimensionNoteSchema.parse({
    dimension_id: record.dimension_id,
    title: record.title,
    summary: record.summary,
    linked_card_ids: record.evidence.map((entry) => entry.entity_id),
    unresolved_questions: record.structure.open_points,
    updated_at: record.updated_at
  });
}
