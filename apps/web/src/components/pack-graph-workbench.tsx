import { useEffect, useState } from "react";
import type {
  AiSkillRecord,
  CharacterProfileRecord,
  GenerationTaskRecord,
  PackGraphRecord,
  TimelineEntryRecord,
  WorldCardRecord
} from "../lib/api-client";
import {
  bindReferenceNode,
  insertReferenceNode,
  normalizePackGraph
} from "../lib/pack-graph-model";
import { PackGraphCanvas } from "./pack-graph-canvas";
import { PackGraphInspector } from "./pack-graph-inspector";
import { PackGraphPalette } from "./pack-graph-palette";
import { PackGraphValidationPanel } from "./pack-graph-validation-panel";

export function PackGraphWorkbench({
  graph,
  characters,
  cards,
  timelines,
  aiSkills,
  latestDraft,
  onGraphChange,
  onRun,
  onSave
}: {
  graph: PackGraphRecord;
  characters: CharacterProfileRecord[];
  cards: WorldCardRecord[];
  timelines: TimelineEntryRecord[];
  aiSkills: AiSkillRecord[];
  latestDraft: GenerationTaskRecord | null;
  onGraphChange(graph: PackGraphRecord): void;
  onRun(outputNodeId: string, aiSkillId: string): Promise<void>;
  onSave(): Promise<void>;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(graph.output_node_id);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    setSelectedNodeId(graph.output_node_id);
  }, [graph.output_node_id]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === " ") {
        event.preventDefault();
        setPaletteOpen(true);
      }

      if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="pack-graph-layout">
      <div className="pack-graph-sidebar">
        <PackGraphValidationPanel graph={normalizePackGraph(graph)} />
      </div>
      <PackGraphCanvas
        graph={normalizePackGraph(graph)}
        selectedNodeId={selectedNodeId}
        onSelectNode={setSelectedNodeId}
      />
      <PackGraphInspector
        graph={normalizePackGraph(graph)}
        selectedNodeId={selectedNodeId}
        characters={characters}
        cards={cards}
        timelines={timelines}
        aiSkills={aiSkills}
        latestDraft={latestDraft}
        onBindReference={(nodeId, refId) => {
          const selectedName =
            (characters.find((entry) => entry.id === refId)?.name ??
              cards.find((entry) => entry.id === refId)?.title ??
              timelines.find((entry) => entry.id === refId)?.title ??
              aiSkills.find((entry) => entry.id === refId)?.title ??
              null);
          onGraphChange(
            bindReferenceNode(graph, {
              nodeId,
              refId,
              selectedName
            })
          );
        }}
        onRun={onRun}
        onSave={onSave}
      />
      {paletteOpen ? (
        <PackGraphPalette
          onClose={() => setPaletteOpen(false)}
          onInsert={(input) => {
            onGraphChange(insertReferenceNode(graph, input));
            setPaletteOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
