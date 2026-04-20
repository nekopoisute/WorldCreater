import { readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { skillSchema, worldManifestSchema, type Skill } from "@world/domain";

type SaveSkillInput = Omit<Skill, "updated_at">;

function getWorldManifestPath(worldRoot: string): string {
  return join(worldRoot, "world.json");
}

async function touchWorldManifest(worldRoot: string, updatedAt: string): Promise<void> {
  const manifestPath = getWorldManifestPath(worldRoot);
  const raw = await readFile(manifestPath, "utf-8");
  const manifest = worldManifestSchema.parse(JSON.parse(raw));

  await writeFile(
    manifestPath,
    JSON.stringify({ ...manifest, updated_at: updatedAt }, null, 2)
  );
}

export async function saveSkill(
  worldRoot: string,
  input: SaveSkillInput
): Promise<Skill> {
  const skill = skillSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });
  const skillPath = join(worldRoot, "skills", `${skill.id}.json`);

  await writeFile(skillPath, JSON.stringify(skill, null, 2));
  await touchWorldManifest(worldRoot, skill.updated_at);

  return skill;
}

export async function listSkills(worldRoot: string): Promise<Skill[]> {
  const skills: Skill[] = [];
  let files: string[];

  try {
    files = await readdir(join(worldRoot, "skills"));
  } catch {
    return skills;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(worldRoot, "skills", file), "utf-8");
      skills.push(skillSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid skill files.
    }
  }

  skills.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return skills;
}
