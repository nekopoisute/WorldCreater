import { randomUUID } from "node:crypto";
import type { GenerationTask, PackGraphDocument, StoryPackExecutionInput } from "@world/domain";
import { listAiSkills } from "./ai-skill-repository";
import { listCards } from "./card-repository";
import { listCharacters } from "./character-repository";
import { saveGenerationTask } from "./generation-repository";
import { resolvePackGraph } from "./pack-graph-resolver";
import { listTimelines } from "./timeline-repository";

export async function runPackGraphSkill({
  worldRoot,
  graph,
  outputNodeId,
  aiSkillId,
  generate
}: {
  worldRoot: string;
  graph: PackGraphDocument;
  outputNodeId: string;
  aiSkillId: string;
  generate(input: StoryPackExecutionInput): Promise<Record<string, unknown>>;
}): Promise<GenerationTask> {
  const [characters, cards, timelines, aiSkills] = await Promise.all([
    listCharacters(worldRoot),
    listCards(worldRoot),
    listTimelines(worldRoot),
    listAiSkills(worldRoot)
  ]);
  const input = resolvePackGraph({
    graph,
    outputNodeId,
    aiSkillId,
    characters,
    cards,
    timelines,
    aiSkills
  });
  const draft = await generate(input);

  return saveGenerationTask(worldRoot, {
    id: randomUUID(),
    scope: "pack-graph",
    target_id: graph.id,
    skill_id: aiSkillId,
    status: "completed",
    input_snapshot: {
      execution_input: input
    },
    suggestion_draft: draft
  });
}
