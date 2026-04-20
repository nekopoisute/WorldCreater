import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../app";

describe("map routes", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(tempDirs.map((dir) => rm(dir, { recursive: true, force: true })));
    tempDirs.length = 0;
  });

  it("creates, updates, lists, fetches, and deletes editable map documents", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-maps-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Glass Harbor",
        summary: "Tidebound intrigue",
        default_language: "zh-CN"
      }
    });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/worlds/glass-harbor/maps",
      payload: {
        title: "Glass Harbor Atlas",
        style: "parchment",
        seed: 42
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const createdMap = createResponse.json() as {
      id: string;
      title: string;
      world_id: string;
      labels: Array<{ text: string }>;
      landmasses: Array<unknown>;
    };
    expect(createdMap).toEqual(
      expect.objectContaining({
        world_id: "glass-harbor",
        title: "Glass Harbor Atlas"
      })
    );
    expect(createdMap.id).toMatch(/^glass-harbor-atlas-/);
    expect(createdMap.landmasses).toEqual([]);
    expect(createdMap.labels[0]?.text).toBe("Glass Harbor Atlas");

    const listResponse = await app.inject({
      method: "GET",
      url: "/api/worlds/glass-harbor/maps"
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: createdMap.id })])
    );

    const saveResponse = await app.inject({
      method: "PUT",
      url: `/api/worlds/glass-harbor/maps/${createdMap.id}`,
      payload: {
        id: "ignored-by-route",
        world_id: "ignored-by-route",
        title: "Glass Harbor Revised",
        seed: 84,
        style: "ink",
        viewport: {
          width: 1000,
          height: 700
        },
        landmasses: [
          {
            id: "mainland",
            grid: {
              origin_x: 96,
              origin_y: 112,
              cell_size: 8,
              width: 8,
              height: 8,
              cells: [
                0, 0, 1, 1, 1, 0, 0, 0,
                0, 1, 1, 1, 1, 1, 0, 0,
                1, 1, 1, 1, 1, 1, 1, 0,
                1, 1, 1, 1, 1, 1, 1, 0,
                0, 1, 1, 1, 1, 1, 0, 0,
                0, 0, 1, 1, 1, 0, 0, 0,
                0, 0, 0, 1, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0
              ]
            },
            points: [
              [100, 120],
              [520, 180],
              [260, 420]
            ]
          }
        ],
        river_layer: {
          stamps: [
            {
              x: 200,
              y: 180,
              radius: 18,
              flow: 1,
              jitterSeed: 4
            },
            {
              x: 240,
              y: 240,
              radius: 18,
              flow: 1,
              jitterSeed: 5
            }
          ]
        },
        regions: [],
        markers: [],
        settlements: [
          {
            id: "city-1",
            kind: "city",
            x: 280,
            y: 260,
            name: "Glass Harbor"
          }
        ],
        resources: [],
        labels: [
          {
            id: "label-1",
            text: "Inner Bay",
            x: 300,
            y: 200
          }
        ],
        assets: []
      }
    });

    expect(saveResponse.statusCode).toBe(200);
    expect(saveResponse.json()).toEqual(
      expect.objectContaining({
        id: createdMap.id,
        world_id: "glass-harbor",
        title: "Glass Harbor Revised",
        style: "ink",
        river_layer: {
          stamps: expect.arrayContaining([
            expect.objectContaining({ x: 200, y: 180, radius: 18 })
          ])
        }
      })
    );

    const getResponse = await app.inject({
      method: "GET",
      url: `/api/worlds/glass-harbor/maps/${createdMap.id}`
    });

    expect(getResponse.statusCode).toBe(200);
    expect(getResponse.json()).toEqual(
      expect.objectContaining({
        settlements: [expect.objectContaining({ id: "city-1", kind: "city" })]
      })
    );

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/api/worlds/glass-harbor/maps/${createdMap.id}`
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({ deleted_id: createdMap.id });

    const missingResponse = await app.inject({
      method: "GET",
      url: `/api/worlds/glass-harbor/maps/${createdMap.id}`
    });

    expect(missingResponse.statusCode).toBe(404);

    await app.close();
  });

  it("generates mountain and city markers with linked labels", async () => {
    const dataRoot = await mkdtemp(join(tmpdir(), "world-api-map-features-"));
    tempDirs.push(dataRoot);
    const app = buildApp({ data_root: dataRoot });

    await app.inject({
      method: "POST",
      url: "/api/worlds",
      payload: {
        title: "Stone Reach",
        summary: "Mountain frontier",
        default_language: "zh-CN"
      }
    });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/worlds/stone-reach/maps",
      payload: {
        title: "Stone Reach Atlas",
        style: "parchment",
        seed: 42
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const createdMap = createResponse.json() as { id: string };

    const mountainsResponse = await app.inject({
      method: "POST",
      url: `/api/worlds/stone-reach/maps/${createdMap.id}/generate-features`,
      payload: {
        feature: "mountains",
        count: 3
      }
    });

    expect(mountainsResponse.statusCode).toBe(200);
    const mountains = mountainsResponse.json() as {
      markers: Array<{ id: string; kind: string; name?: string }>;
      labels: Array<{ target_id?: string; text: string }>;
    };
    expect(mountains.markers).toHaveLength(3);
    expect(mountains.markers.every((marker) => marker.kind === "mountain")).toBe(true);
    expect(
      mountains.labels.every((label) =>
        mountains.markers.some((marker) => marker.id === label.target_id && marker.name === label.text)
      )
    ).toBe(true);

    const citiesResponse = await app.inject({
      method: "POST",
      url: `/api/worlds/stone-reach/maps/${createdMap.id}/generate-features`,
      payload: {
        feature: "cities",
        count: 2
      }
    });

    expect(citiesResponse.statusCode).toBe(200);
    const cities = citiesResponse.json() as {
      settlements: Array<{ id: string; kind: string }>;
      labels: Array<{ target_id?: string }>;
    };
    expect(cities.settlements).toHaveLength(2);
    expect(cities.settlements.every((settlement) => settlement.kind === "city")).toBe(true);
    expect(
      cities.labels.every((label) =>
        cities.settlements.some((settlement) => settlement.id === label.target_id)
      )
    ).toBe(true);

    await app.close();
  });
});
