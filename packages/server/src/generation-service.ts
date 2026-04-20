import { randomUUID } from "node:crypto";
import type { GenerationTask } from "@world/domain";
import { saveGenerationTask } from "./generation-repository";

export async function runPackSkill({
  worldRoot,
  packId,
  skillId,
  generate
}: {
  worldRoot: string;
  packId: string;
  skillId: string;
  generate(): Promise<Record<string, unknown>>;
}): Promise<GenerationTask> {
  const draft = await generate();

  return saveGenerationTask(worldRoot, {
    id: randomUUID(),
    scope: "pack",
    target_id: packId,
    skill_id: skillId,
    status: "completed",
    input_snapshot: {
      pack_id: packId,
      skill_id: skillId
    },
    suggestion_draft: draft
  });
}
