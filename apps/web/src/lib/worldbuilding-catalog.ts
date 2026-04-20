import type {
  DimensionTemplateDefinition,
  DimensionTemplateId
} from "@world/domain";
import {
  dimensionTemplateGroupCatalog,
  getDimensionTemplate
} from "@world/domain";
import type { DimensionRecordRecord, WorldCardRecord } from "./api-client";

export type DimensionDefinition = DimensionTemplateDefinition;

export type DimensionCatalogGroup = {
  id: string;
  label: string;
  items: DimensionDefinition[];
};

export type DimensionCatalogItem = DimensionDefinition & {
  note: DimensionRecordRecord | null;
  progress: number;
  evidenceCount: number;
  reviewStatus: DimensionRecordRecord["review"]["status"];
  issueCount: number;
};

export function listDimensionCatalogGroups(): DimensionCatalogGroup[] {
  return dimensionTemplateGroupCatalog.map((group) => ({
    id: group.id,
    label: group.label,
    items: [...group.items]
  }));
}

export function getDimensionDefinition(
  dimensionId: string
): DimensionDefinition | undefined {
  return getDimensionTemplate(dimensionId);
}

export function buildDimensionCatalog(notes: DimensionRecordRecord[]): Array<{
  id: string;
  label: string;
  items: DimensionCatalogItem[];
}> {
  return dimensionTemplateGroupCatalog.map((group) => ({
    id: group.id,
    label: group.label,
    items: group.items.map((dimension) => {
      const note =
        notes.find((entry) => entry.dimension_id === dimension.id) ??
        notes.find((entry) => dimension.legacyIds.includes(entry.dimension_id));

      return {
        ...dimension,
        note: note ?? null,
        progress: note?.review.progress ?? 0,
        evidenceCount: note?.evidence.length ?? 0,
        reviewStatus: note?.review.status ?? "draft",
        issueCount: note?.review.issue_count ?? dimension.starterQuestions.length
      };
    })
  }));
}

export function buildStarterCard(
  cardType: WorldCardRecord["type"],
  title: string,
  cardId: string,
  createdAt: string,
  fields: Record<string, unknown> = {}
): WorldCardRecord {
  return {
    id: cardId,
    type: cardType,
    title,
    summary: "",
    tags: [],
    status: "draft",
    fields,
    references: [],
    source: {
      kind: "user",
      created_at: createdAt
    }
  };
}

export function normalizeDimensionId(
  dimensionId: string
): DimensionTemplateId | string {
  return getDimensionTemplate(dimensionId)?.id ?? dimensionId;
}
