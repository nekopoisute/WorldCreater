import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PackGraphWorkbench } from "../components/pack-graph-workbench";
import { WorkbenchShell } from "../components/workbench-shell";
import type {
  AiSkillRecord,
  ApiClient,
  CharacterProfileRecord,
  GenerationTaskRecord,
  PackGraphRecord,
  TimelineEntryRecord,
  WorldCardRecord
} from "../lib/api-client";
import { createBlankPackGraph, normalizePackGraph } from "../lib/pack-graph-model";

export function PackWorkshopPage({
  api
}: {
  api: Pick<
    ApiClient,
    | "listPackGraphs"
    | "savePackGraph"
    | "listCards"
    | "listTimelines"
    | "listAiSkills"
    | "listCharacters"
    | "runPackGraph"
  >;
}) {
  const { worldId = "" } = useParams();
  const [graph, setGraph] = useState<PackGraphRecord>(createBlankPackGraph());
  const [cards, setCards] = useState<WorldCardRecord[]>([]);
  const [timelines, setTimelines] = useState<TimelineEntryRecord[]>([]);
  const [aiSkills, setAiSkills] = useState<AiSkillRecord[]>([]);
  const [characters, setCharacters] = useState<CharacterProfileRecord[]>([]);
  const [draft, setDraft] = useState<GenerationTaskRecord | null>(null);

  useEffect(() => {
    void Promise.all([
      api.listPackGraphs(worldId),
      api.listCards(worldId),
      api.listTimelines(worldId),
      api.listAiSkills(worldId),
      api.listCharacters(worldId)
    ]).then(([graphs, nextCards, nextTimelines, nextAiSkills, nextCharacters]) => {
      setGraph(normalizePackGraph(graphs[0] ?? createBlankPackGraph()));
      setCards(nextCards);
      setTimelines(nextTimelines);
      setAiSkills(nextAiSkills);
      setCharacters(nextCharacters);
    });
  }, [api, worldId]);

  async function saveGraph(currentGraph: PackGraphRecord): Promise<PackGraphRecord> {
    return api.savePackGraph(worldId, normalizePackGraph(currentGraph));
  }

  return (
    <WorkbenchShell title="卡包工坊" worldId={worldId} section="packs">
      <PackGraphWorkbench
        graph={graph}
        characters={characters}
        cards={cards}
        timelines={timelines}
        aiSkills={aiSkills}
        latestDraft={draft}
        onGraphChange={setGraph}
        onSave={async () => {
          const saved = await saveGraph(graph);
          setGraph(saved);
        }}
        onRun={async (outputNodeId, aiSkillId) => {
          const saved = await saveGraph(graph);
          setGraph(saved);
          const nextDraft = await api.runPackGraph({
            worldId,
            graphId: saved.id,
            outputNodeId,
            aiSkillId
          });
          setDraft(nextDraft);
        }}
      />
    </WorkbenchShell>
  );
}
