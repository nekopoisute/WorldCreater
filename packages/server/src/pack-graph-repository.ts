import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  packGraphDocumentSchema,
  worldManifestSchema,
  type PackGraphDocument
} from "@world/domain";

type SavePackGraphInput = Omit<PackGraphDocument, "updated_at">;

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

export async function savePackGraph(
  worldRoot: string,
  input: SavePackGraphInput
): Promise<PackGraphDocument> {
  const graph = packGraphDocumentSchema.parse({
    ...input,
    updated_at: new Date().toISOString()
  });

  await mkdir(join(worldRoot, "pack-graphs"), { recursive: true });
  await writeFile(
    join(worldRoot, "pack-graphs", `${graph.id}.json`),
    JSON.stringify(graph, null, 2)
  );
  await touchWorldManifest(worldRoot, graph.updated_at);

  return graph;
}

export async function listPackGraphs(worldRoot: string): Promise<PackGraphDocument[]> {
  const graphs: PackGraphDocument[] = [];
  let files: string[];

  try {
    files = await readdir(join(worldRoot, "pack-graphs"));
  } catch {
    return graphs;
  }

  for (const file of files) {
    if (!file.endsWith(".json")) {
      continue;
    }

    try {
      const raw = await readFile(join(worldRoot, "pack-graphs", file), "utf-8");
      graphs.push(packGraphDocumentSchema.parse(JSON.parse(raw)));
    } catch {
      // Ignore invalid pack graph files.
    }
  }

  graphs.sort(
    (left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)
  );

  return graphs;
}
