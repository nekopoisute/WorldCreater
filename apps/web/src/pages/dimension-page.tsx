import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { DimensionWorkspace } from "../components/dimension-workspace";
import { WorkbenchShell } from "../components/workbench-shell";
import type {
  ApiClient,
  DimensionRecordRecord,
  EntityIndexEntryRecord,
  WorldSummary
} from "../lib/api-client";
import {
  createBlankDimensionRecord,
  ensurePinnedSections,
  mergeDimensionSuggestions
} from "../lib/dimension-workbench";
import { getDimensionDefinition, normalizeDimensionId } from "../lib/worldbuilding-catalog";

export function DimensionPage({
  api
}: {
  api: Pick<
    ApiClient,
    | "getWorld"
    | "listDimensions"
    | "listEntities"
    | "saveDimension"
    | "suggestDimensionSection"
  >;
}) {
  const { worldId = "", dimensionId = "" } = useParams();
  const [world, setWorld] = useState<WorldSummary | null>(null);
  const [record, setRecord] = useState<DimensionRecordRecord | null>(null);
  const [entityOptions, setEntityOptions] = useState<EntityIndexEntryRecord[]>([]);

  useEffect(() => {
    let isActive = true;

    async function loadDimension() {
      const [nextWorld, dimensions, entities] = await Promise.all([
        api.getWorld(worldId),
        api.listDimensions(worldId),
        api.listEntities(worldId)
      ]);

      if (!isActive) {
        return;
      }

      const definition = getDimensionDefinition(dimensionId);
      const normalizedDimensionId = normalizeDimensionId(dimensionId);

      const existing =
        dimensions.find((entry) => entry.dimension_id === normalizedDimensionId) ??
        dimensions.find((entry) => entry.dimension_id === dimensionId);

      setWorld(nextWorld);
      setEntityOptions(entities);
      setRecord(
        existing && definition
          ? ensurePinnedSections(existing, definition)
          : existing ?? (definition ? createBlankDimensionRecord(definition) : null)
      );
    }

    void loadDimension();

    return () => {
      isActive = false;
    };
  }, [api, dimensionId, worldId]);

  const template = getDimensionDefinition(dimensionId);

  if (!world || !record || !template) {
    return <main className="page-state">Loading dimension workspace...</main>;
  }

  return (
    <WorkbenchShell title={world.title} worldId={worldId} section="dimensions">
      <DimensionWorkspace
        template={template}
        record={record}
        entityOptions={entityOptions}
        onChange={setRecord}
        onSuggestSection={async (sectionId) => {
          // Auto-save first so the server has the record
          await api.saveDimension(worldId, dimensionId, {
            title: record.title,
            summary: record.summary,
            structure: record.structure,
            essay: record.essay,
            sections: record.sections ?? [],
            evidence: record.evidence,
            llm_workspace: record.llm_workspace
          });
          const suggestions = await api.suggestDimensionSection(
            worldId,
            dimensionId,
            sectionId
          );
          setRecord((current) =>
            current ? mergeDimensionSuggestions(current, suggestions) : current
          );
        }}
        onSave={async () => {
          const saved = await api.saveDimension(worldId, dimensionId, {
            title: record.title,
            summary: record.summary,
            structure: record.structure,
            essay: record.essay,
            sections: record.sections ?? [],
            evidence: record.evidence,
            llm_workspace: record.llm_workspace
          });
          setRecord(saved);
        }}
      />
    </WorkbenchShell>
  );
}
