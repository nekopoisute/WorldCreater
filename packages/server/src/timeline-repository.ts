import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  timelineEntrySchema,
  worldManifestSchema,
  type TimelineEntry
} from "@world/domain";

type SaveTimelineInput = Omit<TimelineEntry, "updated_at">;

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

export async function saveTimeline(
  worldRoot: string,
  input: SaveTimelineInput
): Promise<TimelineEntry> {
  const timeline = timelineEntrySchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  await mkdir(join(worldRoot, "timelines"), { recursive: true });
  await writeFile(
    join(worldRoot, "timelines", `${timeline.id}.json`),
    JSON.stringify(timeline, null, 2)
  );
  await touchWorldManifest(worldRoot, timeline.updated_at);

  return timeline;
}

export async function listTimelines(worldRoot: string): Promise<TimelineEntry[]> {
  const timelines: TimelineEntry[] = [];
  let files: string[];

  try {
    files = await readdir(join(worldRoot, "timelines"));
  } catch {
    return timelines;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(worldRoot, "timelines", file), "utf-8");
      timelines.push(timelineEntrySchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid timeline files.
    }
  }

  timelines.sort((left, right) => left.order - right.order || left.id.localeCompare(right.id));

  return timelines;
}
