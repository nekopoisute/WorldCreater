import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  characterSkillSchema,
  type CharacterSkill
} from "@world/domain";

const CHARACTER_SKILL_DIRECTORY = "character-skills";

type SaveCharacterSkillInput = Omit<CharacterSkill, "updated_at">;

function getCharacterSkillPath(projectRoot: string, skillId: string): string {
  return join(projectRoot, CHARACTER_SKILL_DIRECTORY, `${skillId}.json`);
}

export async function saveCharacterSkill(
  projectRoot: string,
  input: SaveCharacterSkillInput
): Promise<CharacterSkill> {
  const skill = characterSkillSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const filePath = getCharacterSkillPath(projectRoot, skill.id);

  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(skill, null, 2));

  return skill;
}

export async function listCharacterSkills(projectRoot: string): Promise<CharacterSkill[]> {
  const skills: CharacterSkill[] = [];
  let files: string[];

  try {
    files = await readdir(join(projectRoot, CHARACTER_SKILL_DIRECTORY));
  } catch {
    return skills;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(projectRoot, CHARACTER_SKILL_DIRECTORY, file), "utf-8");
      skills.push(characterSkillSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid skill files.
    }
  }

  skills.sort((left, right) => left.name.localeCompare(right.name, "en"));

  return skills;
}

export async function deleteCharacterSkill(projectRoot: string, skillId: string): Promise<void> {
  await rm(getCharacterSkillPath(projectRoot, skillId), { force: true });
}
