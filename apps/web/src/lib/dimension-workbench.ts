import {
  type DimensionTemplateId,
  dimensionEssaySectionCatalog,
  dimensionEvidenceGroupCatalog,
  dimensionFieldCatalog,
  type DimensionEvidenceGroupId,
  type DimensionRecord,
  type DimensionSection,
  type DimensionSuggestionWorkspace,
  type DimensionTemplateDefinition
} from "@world/domain";
import type {
  DimensionRecordRecord,
  DimensionSuggestionResult,
  EntityIndexEntryRecord
} from "./api-client";

export function createBlankDimensionRecord(
  template: DimensionTemplateDefinition
): DimensionRecordRecord {
  const now = new Date().toISOString();
  const pinnedSections = template.defaultSections.map((title, index) => ({
    id: `pinned-${template.id}-${index}`,
    title,
    body: "",
    order: index,
    pinned: true,
    created_at: now
  }));

  return {
    dimension_id: template.id,
    title: template.title,
    summary: "",
    structure: {
      thesis: "",
      current_conclusion: "",
      preconditions: [],
      carriers: [],
      main_tensions: [],
      failure_effects: [],
      affects: [],
      depends_on: [],
      open_points: [...template.starterQuestions]
    },
    essay: {
      definition: "",
      operation: "",
      exceptions: "",
      typical_scenes: "",
      misreading: "",
      narrative_value: ""
    },
    evidence: [],
    review: {
      status: "draft",
      progress: 0,
      issue_count: 0
    },
    sections: pinnedSections,
    llm_workspace: {
      structure_suggestions: [],
      essay_suggestions: [],
      evidence_suggestions: [],
      section_suggestions: []
    }
  };
}

export function ensurePinnedSections(
  record: DimensionRecordRecord,
  template: DimensionTemplateDefinition
): DimensionRecordRecord {
  const existing = record.sections ?? [];
  const existingIds = new Set(existing.map((s) => s.id));
  const now = new Date().toISOString();

  const missing = template.defaultSections
    .map((title, index) => ({
      id: `pinned-${template.id}-${index}`,
      title,
      body: "",
      order: index,
      pinned: true,
      created_at: now
    }))
    .filter((s) => !existingIds.has(s.id));

  if (missing.length === 0) return record;

  return {
    ...record,
    sections: [...missing, ...existing.map((s, i) => ({ ...s, order: missing.length + i }))]
  };
}

export function updateStructureField(
  record: DimensionRecordRecord,
  fieldId: keyof DimensionRecord["structure"],
  value: string | string[]
): DimensionRecordRecord {
  return {
    ...record,
    structure: {
      ...record.structure,
      [fieldId]: value
    }
  };
}

export function updateEssayField(
  record: DimensionRecordRecord,
  sectionId: keyof DimensionRecord["essay"],
  value: string
): DimensionRecordRecord {
  return {
    ...record,
    essay: {
      ...record.essay,
      [sectionId]: value
    }
  };
}

export function createDimensionSection(title = "新子版面"): DimensionSection {
  return {
    id: `section-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    title,
    body: "",
    order: 0,
    created_at: new Date().toISOString()
  };
}

export function updateDimensionSection(
  record: DimensionRecordRecord,
  sectionId: string,
  updates: Partial<Pick<DimensionSection, "title" | "body">>
): DimensionRecordRecord {
  return {
    ...record,
    sections: (record.sections ?? []).map((section) =>
      section.id === sectionId ? { ...section, ...updates } : section
    )
  };
}

export function moveDimensionSection(
  record: DimensionRecordRecord,
  sectionId: string,
  direction: "up" | "down"
): DimensionRecordRecord {
  const sections = [...(record.sections ?? [])].sort((left, right) => left.order - right.order);
  const index = sections.findIndex((section) => section.id === sectionId);

  if (index === -1) {
    return record;
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;

  if (targetIndex < 0 || targetIndex >= sections.length) {
    return record;
  }

  [sections[index], sections[targetIndex]] = [sections[targetIndex], sections[index]];

  return {
    ...record,
    sections: sections.map((section, nextIndex) => ({
      ...section,
      order: nextIndex
    }))
  };
}

export function removeDimensionSection(
  record: DimensionRecordRecord,
  sectionId: string
): DimensionRecordRecord {
  return {
    ...record,
    sections: (record.sections ?? []).filter((section) => section.id !== sectionId)
  };
}

export function createEvidenceRow(groupId: DimensionEvidenceGroupId) {
  const defaultKind =
    dimensionEvidenceGroupCatalog.find((group) => group.id === groupId)
      ?.allowedEntityKinds[0] ?? "character";

  return {
    id: `evidence-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    group_id: groupId,
    entity_id: "",
    entity_kind: defaultKind,
    note: ""
  } satisfies DimensionRecordRecord["evidence"][number];
}

export function mergeDimensionSuggestions(
  record: DimensionRecordRecord,
  suggestions: DimensionSuggestionResult
): DimensionRecordRecord {
  return {
    ...record,
    llm_workspace: {
      ...record.llm_workspace,
      structure_suggestions: [
        ...record.llm_workspace.structure_suggestions,
        ...suggestions.structure_suggestions
      ],
      essay_suggestions: [
        ...record.llm_workspace.essay_suggestions,
        ...suggestions.essay_suggestions
      ],
      evidence_suggestions: [
        ...record.llm_workspace.evidence_suggestions,
        ...suggestions.evidence_suggestions
      ],
      section_suggestions: [
        ...(record.llm_workspace.section_suggestions ?? []),
        ...(suggestions.section_suggestions ?? [])
      ]
    }
  };
}

export function adoptStructureSuggestion(
  record: DimensionRecordRecord,
  suggestion: DimensionSuggestionWorkspace["structure_suggestions"][number]
): DimensionRecordRecord {
  return {
    ...record,
    structure: {
      ...record.structure,
      [suggestion.field_id]: suggestion.value
    },
    llm_workspace: {
      ...record.llm_workspace,
      structure_suggestions: record.llm_workspace.structure_suggestions.filter(
        (entry) =>
          !(
            entry.field_id === suggestion.field_id &&
            JSON.stringify(entry.value) === JSON.stringify(suggestion.value) &&
            entry.reason === suggestion.reason
          )
      )
    }
  };
}

export function adoptEssaySuggestion(
  record: DimensionRecordRecord,
  suggestion: DimensionSuggestionWorkspace["essay_suggestions"][number]
): DimensionRecordRecord {
  return {
    ...record,
    essay: {
      ...record.essay,
      [suggestion.section_id]: suggestion.content
    },
    llm_workspace: {
      ...record.llm_workspace,
      essay_suggestions: record.llm_workspace.essay_suggestions.filter(
        (entry) =>
          !(
            entry.section_id === suggestion.section_id &&
            entry.content === suggestion.content &&
            entry.reason === suggestion.reason
          )
      )
    }
  };
}

export function adoptSectionSuggestion(
  record: DimensionRecordRecord,
  suggestion: NonNullable<DimensionSuggestionWorkspace["section_suggestions"]>[number]
): DimensionRecordRecord {
  return {
    ...record,
    sections: (record.sections ?? []).map((section) =>
      section.id === suggestion.section_id
        ? {
            ...section,
            body: suggestion.content
          }
        : section
    ),
    llm_workspace: {
      ...record.llm_workspace,
      section_suggestions: (record.llm_workspace.section_suggestions ?? []).filter(
        (entry) =>
          !(
            entry.section_id === suggestion.section_id &&
            entry.content === suggestion.content &&
            entry.reason === suggestion.reason
          )
      )
    }
  };
}

export function adoptEvidenceSuggestion(
  record: DimensionRecordRecord,
  suggestion: DimensionSuggestionWorkspace["evidence_suggestions"][number]
): DimensionRecordRecord {
  return {
    ...record,
    evidence: [
      ...record.evidence,
      {
        ...createEvidenceRow(suggestion.group_id),
        entity_id: suggestion.entity_id,
        entity_kind: suggestion.entity_kind
      }
    ],
    llm_workspace: {
      ...record.llm_workspace,
      evidence_suggestions: record.llm_workspace.evidence_suggestions.filter(
        (entry) =>
          !(
            entry.entity_id === suggestion.entity_id &&
            entry.entity_kind === suggestion.entity_kind &&
            entry.group_id === suggestion.group_id &&
            entry.reason === suggestion.reason
          )
      )
    }
  };
}

export function toggleDimensionReference(
  record: DimensionRecordRecord,
  fieldId: "affects" | "depends_on",
  dimensionId: DimensionTemplateId
): DimensionRecordRecord {
  const current = record.structure[fieldId];
  const next = current.includes(dimensionId)
    ? current.filter((entry) => entry !== dimensionId)
    : [...current, dimensionId];

  return updateStructureField(record, fieldId, next);
}

export function updateEvidenceEntity(
  record: DimensionRecordRecord,
  evidenceId: string,
  entity: EntityIndexEntryRecord | null
): DimensionRecordRecord {
  return {
    ...record,
    evidence: record.evidence.map((entry) =>
      entry.id === evidenceId
        ? {
            ...entry,
            entity_id: entity?.id ?? "",
            entity_kind: entity?.kind ?? entry.entity_kind
          }
        : entry
    )
  };
}

export function removeEvidenceRow(
  record: DimensionRecordRecord,
  evidenceId: string
): DimensionRecordRecord {
  return {
    ...record,
    evidence: record.evidence.filter((entry) => entry.id !== evidenceId)
  };
}

export const structureFieldMap = Object.fromEntries(
  dimensionFieldCatalog.map((field) => [field.id, field])
) as Record<
  (typeof dimensionFieldCatalog)[number]["id"],
  (typeof dimensionFieldCatalog)[number]
>;

export const essaySectionMap = Object.fromEntries(
  dimensionEssaySectionCatalog.map((section) => [section.id, section])
) as Record<
  (typeof dimensionEssaySectionCatalog)[number]["id"],
  (typeof dimensionEssaySectionCatalog)[number]
>;
