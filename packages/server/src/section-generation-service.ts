import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { worldManifestSchema, type DimensionRecord } from "@world/domain";
import type { DimensionSectionGenerationInput, DimensionSuggestionResult } from "@world/llm";
import { listCards } from "./card-repository";
import { listCharacters } from "./character-repository";
import { getDimensionRecord } from "./dimension-repository";

type GenerateDimensionSectionSuggestionArgs = {
  worldRoot: string;
  dimensionId: string;
  sectionId: string;
  prompt: string;
  generateDimensionSection(
    input: DimensionSectionGenerationInput
  ): Promise<DimensionSuggestionResult>;
};

type WorldSummaryContext = {
  id: string;
  title: string;
  summary?: string;
};

export async function generateDimensionSectionSuggestion({
  worldRoot,
  dimensionId,
  sectionId,
  prompt,
  generateDimensionSection
}: GenerateDimensionSectionSuggestionArgs): Promise<DimensionSuggestionResult> {
  const [world, record, cards, characters] = await Promise.all([
    readWorldSummary(worldRoot),
    getDimensionRecord(worldRoot, dimensionId),
    listCards(worldRoot),
    listCharacters(worldRoot)
  ]);

  if (!record) {
    throw new Error("Dimension not found.");
  }

  const targetSection = (record.sections ?? []).find((section) => section.id === sectionId);
  if (!targetSection) {
    throw new Error("Section not found.");
  }

  const entityMap = new Map<string, { title: string; summary?: string }>([
    ...cards.map((card) => [card.id, { title: card.title, summary: card.summary }] as const),
    ...characters.map((character) => [character.id, { title: character.name, summary: character.summary }] as const)
  ]);

  return generateDimensionSection({
    world,
    dimension: {
      id: record.dimension_id,
      title: record.title,
      summary: record.summary
    },
    target_section: {
      id: targetSection.id,
      title: targetSection.title,
      body: targetSection.body,
      pinned: Boolean(targetSection.pinned)
    },
    sibling_sections: (record.sections ?? [])
      .filter((section) => section.id !== sectionId)
      .map((section) => ({
        id: section.id,
        title: section.title,
        body_excerpt: section.body.slice(0, 240)
      })),
    evidence: buildEvidenceContext(record, entityMap),
    user_prompt: prompt
  });
}

async function readWorldSummary(worldRoot: string): Promise<WorldSummaryContext> {
  const raw = await readFile(join(worldRoot, "world.json"), "utf-8");
  const world = worldManifestSchema.parse(JSON.parse(raw));
  return {
    id: world.id,
    title: world.title,
    summary: world.summary
  };
}

function buildEvidenceContext(
  record: DimensionRecord,
  entityMap: Map<string, { title: string; summary?: string }>
): DimensionSectionGenerationInput["evidence"] {
  return record.evidence.map((entry) => ({
    entity_id: entry.entity_id,
    entity_kind: entry.entity_kind,
    group_id: entry.group_id,
    title: entityMap.get(entry.entity_id)?.title,
    summary: entityMap.get(entry.entity_id)?.summary,
    reason: entry.note
  }));
}
