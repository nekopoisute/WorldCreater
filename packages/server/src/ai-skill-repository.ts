import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  aiSkillEntitySchema,
  type AiSkillEntity
} from "@world/domain";

const AI_SKILL_DIRECTORY = "ai-skills";

type SaveAiSkillInput = Omit<AiSkillEntity, "updated_at">;

function getAiSkillPath(projectRoot: string, skillId: string): string {
  return join(projectRoot, AI_SKILL_DIRECTORY, `${skillId}.json`);
}

export async function saveAiSkill(
  projectRoot: string,
  input: SaveAiSkillInput
): Promise<AiSkillEntity> {
  const skill = aiSkillEntitySchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const filePath = getAiSkillPath(projectRoot, skill.id);

  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(skill, null, 2));

  return skill;
}

export async function listAiSkills(projectRoot: string): Promise<AiSkillEntity[]> {
  const skills: AiSkillEntity[] = [];
  let files: string[];

  try {
    files = await readdir(join(projectRoot, AI_SKILL_DIRECTORY));
  } catch {
    return skills;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(projectRoot, AI_SKILL_DIRECTORY, file), "utf-8");
      skills.push(aiSkillEntitySchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid AI skill files.
    }
  }

  skills.sort((left, right) => left.title.localeCompare(right.title, "en"));

  return skills;
}

export async function deleteAiSkill(projectRoot: string, skillId: string): Promise<void> {
  await rm(getAiSkillPath(projectRoot, skillId), { force: true });
}
