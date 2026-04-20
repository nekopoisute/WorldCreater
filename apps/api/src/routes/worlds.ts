import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import {
  dimensionTemplateGroupCatalog,
  type MapStyle,
  type CharacterProfile,
  type WorldMap
} from "@world/domain";
import {
  createWorld,
  deleteMap,
  deleteEntity,
  deleteWorld,
  getMap,
  getDimensionRecord,
  getWorld,
  listAiSkills,
  listCards,
  listCharacterSkills,
  listCharacters,
  listDimensionRecords,
  listGenerationTasks,
  listMaps,
  listPackGraphs,
  listPacks,
  listSkills,
  listTimelines,
  listWorlds,
  loadSettings,
  saveAiSkill,
  saveCard,
  saveCharacter,
  saveCharacterSkill,
  saveDimensionRecord,
  saveMap,
  savePack,
  savePackGraph,
  saveSkill,
  saveTimeline,
  type CreateWorldInput
} from "@world/server";
import type { FastifyInstance } from "fastify";
import {
  createCharacterDialogue,
  createCharacterRoleplayReply,
  deleteCharacterDialogue,
  getCharacterDialogue,
  listCharacterDialogues
} from "../character-roleplay";
import type { AppConfig } from "../config";

type WorldParams = { worldId: string };
type DimensionParams = { worldId: string; dimensionId: string };
type EntityParams = { worldId: string; kind: string; entityId: string };
type CardParams = { worldId: string; cardId: string };
type MapParams = { worldId: string; mapId: string };
type AssetParams = { worldId: string; assetName: string };
type CreateMapInput = {
  title: string;
  style?: MapStyle;
  seed?: number;
  viewport?: {
    width: number;
    height: number;
  };
};
type SuggestMapNamesInput = {
  target: "map" | "marker" | "settlement" | "resource" | "label";
  count?: number;
  marker_kind?: "city" | "mountain" | "ruin" | "port" | "landmark";
  context?: string;
};
type GenerateMapFeaturesInput = {
  feature: "mountains" | "cities";
  count?: number;
  context?: string;
};
type CharacterRoleplayInput = {
  action?: string;
  speech?: string;
  session_id?: string;
  character_snapshot?: CharacterProfile;
};
type CharacterDialogueCreateInput = {
  metadata?: {
    title?: string;
    scene?: string;
    time_label?: string;
    participants?: string;
    references?: Array<{
      entity_id: string;
      kind: string;
      name: string;
      field: "title" | "scene" | "time_label" | "participants";
    }>;
  };
};
type CharacterDialogueListQuery = {
  limit?: string;
  query?: string;
};
type ImageGenerationInput = {
  prompt?: string;
  negative_prompt?: string;
  provider?: "comfyui" | "openai-images";
};
type GeneratedImageAsset = {
  bytes: Buffer;
  mimeType: string;
};

export function registerWorldRoutes(app: FastifyInstance, config: AppConfig): void {
  app.get("/api/worlds", async () => listWorlds(config.data_root));

  app.post<{ Body: CreateWorldInput }>("/api/worlds", async (request, reply) => {
    const world = await createWorld(config.data_root, request.body);
    return reply.code(201).send(world);
  });

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return world;
  });

  app.get<{ Params: AssetParams }>(
    "/api/worlds/:worldId/assets/:assetName",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const assetName = request.params.assetName.trim();

      if (!isSafeAssetName(assetName)) {
        return reply.code(400).send({ message: "Invalid asset name." });
      }

      try {
        const bytes = await readFile(getWorldAssetPath(world.root_dir, assetName));

        return reply
          .header("Cache-Control", "public, max-age=31536000, immutable")
          .type(resolveAssetMimeType(assetName))
          .send(bytes);
      } catch {
        return reply.code(404).send({ message: "Asset not found." });
      }
    }
  );

  app.delete<{ Params: WorldParams }>("/api/worlds/:worldId", async (request, reply) => {
    const result = await deleteWorld(config.data_root, request.params.worldId);

    if (!result) {
      return reply.code(404).send({ message: "World not found." });
    }

    return result;
  });

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/dashboard", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    const [dimensionRecords, cards, packs] = await Promise.all([
      listDimensionRecords(world.root_dir),
      listCards(world.root_dir),
      listPacks(world.root_dir)
    ]);
    const recordsById = new Map(dimensionRecords.map((record) => [record.dimension_id, record] as const));
    const cardsById = new Map(cards.map((card) => [card.id, card] as const));
    const featuredIds = world.dashboard?.featured_card_ids ?? [];
    const featuredCards = featuredIds
      .map((id) => cardsById.get(id))
      .filter((card): card is NonNullable<typeof card> => Boolean(card));

    return {
      world,
      dimension_groups: dimensionTemplateGroupCatalog.map((group) => ({
        id: group.id,
        label: group.label,
        items: group.items.map((template) => {
          const record = recordsById.get(template.id);

          return {
            id: template.id,
            title: template.title,
            progress: record?.review.progress ?? 0,
            linked_cards: record?.evidence.length ?? 0,
            unresolved: record?.review.issue_count ?? 0
          };
        })
      })),
      featured_cards: featuredCards,
      ready_packs: packs.filter((pack) => pack.status === "ready")
    };
  });

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/maps", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listMaps(world.root_dir);
  });

  app.post<{ Params: WorldParams; Body: CreateMapInput }>(
    "/api/worlds/:worldId/maps",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const map = await saveMap(world.root_dir, createStarterMap(world.id, request.body));
      return reply.code(201).send(map);
    }
  );

  app.get<{ Params: MapParams }>("/api/worlds/:worldId/maps/:mapId", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    const map = await getMap(world.root_dir, request.params.mapId);

    if (!map) {
      return reply.code(404).send({ message: "Map not found." });
    }

    return map;
  });

  app.put<{ Params: MapParams; Body: unknown }>(
    "/api/worlds/:worldId/maps/:mapId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveMap(world.root_dir, {
        ...(request.body as Omit<WorldMap, "updated_at">),
        id: request.params.mapId,
        world_id: world.id
      });
    }
  );

  app.delete<{ Params: MapParams }>(
    "/api/worlds/:worldId/maps/:mapId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const result = await deleteMap(world.root_dir, request.params.mapId);

      if (!result) {
        return reply.code(404).send({ message: "Map not found." });
      }

      return result;
    }
  );

  app.post<{ Params: MapParams; Body: SuggestMapNamesInput }>(
    "/api/worlds/:worldId/maps/:mapId/suggest-names",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const map = await getMap(world.root_dir, request.params.mapId);

      if (!map) {
        return reply.code(404).send({ message: "Map not found." });
      }

      const settings = await loadSettings(config.data_root);
      const names = await suggestMapNames({
        worldTitle: world.title,
        map,
        input: request.body,
        settings
      });

      return { names };
    }
  );

  app.post<{ Params: MapParams; Body: GenerateMapFeaturesInput }>(
    "/api/worlds/:worldId/maps/:mapId/generate-features",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const map = await getMap(world.root_dir, request.params.mapId);

      if (!map) {
        return reply.code(404).send({ message: "Map not found." });
      }

      const settings = await loadSettings(config.data_root);
      const result = await generateMapFeatures({
        worldTitle: world.title,
        map,
        input: request.body,
        settings
      });

      return result;
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/cards", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listCards(world.root_dir);
  });

  app.get<{ Params: CardParams }>("/api/worlds/:worldId/cards/:cardId", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    const cards = await listCards(world.root_dir);
    const card = cards.find((entry) => entry.id === request.params.cardId);

    if (!card) {
      return reply.code(404).send({ message: "Card not found." });
    }

    return card;
  });

  app.put<{ Params: CardParams; Body: unknown }>(
    "/api/worlds/:worldId/cards/:cardId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveCard(world.root_dir, request.body as Parameters<typeof saveCard>[1]);
    }
  );

  app.delete<{ Params: CardParams }>(
    "/api/worlds/:worldId/cards/:cardId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const cards = await listCards(world.root_dir);
      const card = cards.find((entry) => entry.id === request.params.cardId);

      if (!card) {
        return reply.code(404).send({ message: "Card not found." });
      }

      return deleteEntity(world.root_dir, {
        kind: card.type as Parameters<typeof deleteEntity>[1]["kind"],
        id: card.id
      });
    }
  );

  app.post<{ Params: CardParams }>(
    "/api/worlds/:worldId/cards/:cardId/generate-image-prompt",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const cards = await listCards(world.root_dir);
      const card = cards.find((entry) => entry.id === request.params.cardId);

      if (!card) {
        return reply.code(404).send({ message: "Card not found." });
      }

      const settings = await loadSettings(config.data_root);
      const prompt = await generateImagePromptForSubject({
        settings,
        subject: {
          kind: "card",
          title: card.title,
          summary: card.summary,
          details: collectCardImagePromptDetails(card)
        }
      });

      return { prompt };
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/packs", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listPacks(world.root_dir);
  });

  app.put<{ Params: { worldId: string; packId: string }; Body: unknown }>(
    "/api/worlds/:worldId/packs/:packId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return savePack(world.root_dir, request.body as Parameters<typeof savePack>[1]);
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/skills", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listSkills(world.root_dir);
  });

  app.put<{ Params: { worldId: string; skillId: string }; Body: unknown }>(
    "/api/worlds/:worldId/skills/:skillId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveSkill(world.root_dir, request.body as Parameters<typeof saveSkill>[1]);
    }
  );

  app.get<{ Params: WorldParams }>(
    "/api/worlds/:worldId/character-skills",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return listCharacterSkills(world.root_dir);
    }
  );

  app.put<{ Params: { worldId: string; skillId: string }; Body: unknown }>(
    "/api/worlds/:worldId/character-skills/:skillId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveCharacterSkill(
        world.root_dir,
        request.body as Parameters<typeof saveCharacterSkill>[1]
      );
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/ai-skills", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listAiSkills(world.root_dir);
  });

  app.put<{ Params: { worldId: string; skillId: string }; Body: unknown }>(
    "/api/worlds/:worldId/ai-skills/:skillId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveAiSkill(world.root_dir, request.body as Parameters<typeof saveAiSkill>[1]);
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/characters", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listCharacters(world.root_dir);
  });

  app.put<{ Params: { worldId: string; characterId: string }; Body: unknown }>(
    "/api/worlds/:worldId/characters/:characterId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveCharacter(world.root_dir, request.body as Parameters<typeof saveCharacter>[1]);
    }
  );

  app.post<{ Params: { worldId: string; characterId: string } }>(
    "/api/worlds/:worldId/characters/:characterId/generate-image-prompt",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const characters = await listCharacters(world.root_dir);
      const character = characters.find((entry) => entry.id === request.params.characterId);

      if (!character) {
        return reply.code(404).send({ message: "Character not found." });
      }

      const settings = await loadSettings(config.data_root);
      const prompt = await generateImagePromptForSubject({
        settings,
        subject: {
          kind: "character",
          title: character.name,
          summary: character.summary,
          details: collectCharacterImagePromptDetails(character)
        }
      });

      return { prompt };
    }
  );

  app.post<{ Params: WorldParams; Body: ImageGenerationInput }>(
    "/api/worlds/:worldId/images/generate",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const prompt = typeof request.body?.prompt === "string" ? request.body.prompt.trim() : "";

      if (prompt.length === 0) {
        return reply.code(400).send({ message: "Image prompt is required." });
      }

      try {
        const settings = await loadSettings(config.data_root);
        const result = await generateImageAsset({
          settings,
          worldRoot: world.root_dir,
          worldId: world.id,
          input: {
            prompt,
            negative_prompt:
              typeof request.body?.negative_prompt === "string"
                ? request.body.negative_prompt.trim()
                : undefined,
            provider: request.body?.provider ?? "comfyui"
          }
        });

        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Image generation failed.";
        return reply.code(500).send({ message });
      }
    }
  );

  app.post<{ Params: { worldId: string; characterId: string }; Body: CharacterRoleplayInput }>(
    "/api/worlds/:worldId/characters/:characterId/roleplay/reply",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const action = typeof request.body?.action === "string" ? request.body.action.trim() : "";
      const speech = typeof request.body?.speech === "string" ? request.body.speech.trim() : "";

      if (action.length === 0 && speech.length === 0) {
        return reply.code(400).send({ message: "Roleplay action or speech is required." });
      }

      const settings = await loadSettings(config.data_root);

      try {
        const result = await createCharacterRoleplayReply({
          worldRoot: world.root_dir,
          characterId: request.params.characterId,
          action,
          speech,
          session_id: request.body.session_id,
          character_snapshot: request.body.character_snapshot,
          settings
        });

        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Roleplay request failed.";

        if (message === "Character not found.") {
          return reply.code(404).send({ message });
        }

        return reply.code(400).send({ message });
      }
    }
  );

  app.get<{
    Params: { worldId: string; characterId: string };
    Querystring: CharacterDialogueListQuery;
  }>(
    "/api/worlds/:worldId/characters/:characterId/roleplay/dialogues",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return listCharacterDialogues({
        worldRoot: world.root_dir,
        characterId: request.params.characterId,
        limit: parseDialogueListLimit(request.query.limit),
        query: typeof request.query.query === "string" ? request.query.query : undefined
      });
    }
  );

  app.post<{
    Params: { worldId: string; characterId: string };
    Body: CharacterDialogueCreateInput;
  }>(
    "/api/worlds/:worldId/characters/:characterId/roleplay/dialogues",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const dialogue = await createCharacterDialogue({
        worldRoot: world.root_dir,
        characterId: request.params.characterId,
        metadata: {
          title: request.body?.metadata?.title ?? "",
          scene: request.body?.metadata?.scene ?? "",
          time_label: request.body?.metadata?.time_label ?? "",
          participants: request.body?.metadata?.participants ?? "",
          story_direction: request.body?.metadata?.story_direction ?? "",
          auto_turn_limit:
            typeof request.body?.metadata?.auto_turn_limit === "number"
              ? request.body.metadata.auto_turn_limit
              : 8,
          references: request.body?.metadata?.references ?? []
        }
      });

      return reply.code(201).send(dialogue);
    }
  );

  app.get<{ Params: { worldId: string; characterId: string; dialogueId: string } }>(
    "/api/worlds/:worldId/characters/:characterId/roleplay/dialogues/:dialogueId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const dialogue = await getCharacterDialogue({
        worldRoot: world.root_dir,
        characterId: request.params.characterId,
        dialogueId: request.params.dialogueId
      });

      if (!dialogue) {
        return reply.code(404).send({ message: "Dialogue not found." });
      }

      return dialogue;
    }
  );

  app.delete<{ Params: { worldId: string; characterId: string; dialogueId: string } }>(
    "/api/worlds/:worldId/characters/:characterId/roleplay/dialogues/:dialogueId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return deleteCharacterDialogue({
        worldRoot: world.root_dir,
        characterId: request.params.characterId,
        dialogueId: request.params.dialogueId
      });
    }
  );

  app.delete<{ Params: EntityParams }>(
    "/api/worlds/:worldId/entities/:kind/:entityId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return deleteEntity(world.root_dir, {
        kind: request.params.kind as Parameters<typeof deleteEntity>[1]["kind"],
        id: request.params.entityId
      });
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/generations", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listGenerationTasks(world.root_dir);
  });

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/timelines", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listTimelines(world.root_dir);
  });

  app.put<{ Params: { worldId: string; timelineId: string }; Body: unknown }>(
    "/api/worlds/:worldId/timelines/:timelineId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveTimeline(world.root_dir, request.body as Parameters<typeof saveTimeline>[1]);
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/pack-graphs", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listPackGraphs(world.root_dir);
  });

  app.put<{ Params: { worldId: string; graphId: string }; Body: unknown }>(
    "/api/worlds/:worldId/pack-graphs/:graphId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return savePackGraph(world.root_dir, request.body as Parameters<typeof savePackGraph>[1]);
    }
  );

  app.get<{ Params: WorldParams }>("/api/worlds/:worldId/dimensions", async (request, reply) => {
    const world = await getWorld(config.data_root, request.params.worldId);

    if (!world) {
      return reply.code(404).send({ message: "World not found." });
    }

    return listDimensionRecords(world.root_dir);
  });

  app.get<{ Params: DimensionParams }>(
    "/api/worlds/:worldId/dimensions/:dimensionId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      const record = await getDimensionRecord(world.root_dir, request.params.dimensionId);

      if (!record) {
        return reply.code(404).send({ message: "Dimension not found." });
      }

      return record;
    }
  );

  app.put<{ Params: DimensionParams; Body: unknown }>(
    "/api/worlds/:worldId/dimensions/:dimensionId",
    async (request, reply) => {
      const world = await getWorld(config.data_root, request.params.worldId);

      if (!world) {
        return reply.code(404).send({ message: "World not found." });
      }

      return saveDimensionRecord(world.root_dir, {
        ...(request.body as object),
        dimension_id: request.params.dimensionId
      });
    }
  );
}

async function generateImagePromptForSubject(input: {
  settings: Awaited<ReturnType<typeof loadSettings>>;
  subject: {
    kind: "card" | "character";
    title: string;
    summary: string;
    details: string[];
  };
}): Promise<string> {
  if (input.settings?.provider === "openai-compatible") {
    try {
      const generated = await generateImagePromptWithProvider({
        settings: input.settings,
        subject: input.subject
      });

      if (generated.trim().length > 0) {
        return generated.trim();
      }
    } catch {
      // Fall back to a deterministic local prompt when the provider is unavailable.
    }
  }

  return buildLocalImagePrompt(input.subject);
}

async function generateImagePromptWithProvider(input: {
  settings: NonNullable<Awaited<ReturnType<typeof loadSettings>>>;
  subject: {
    kind: "card" | "character";
    title: string;
    summary: string;
    details: string[];
  };
}): Promise<string> {
  const response = await fetch(`${input.settings.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.settings.apiKey}`
    },
    body: JSON.stringify({
      model: input.settings.model,
      messages: [
        {
          role: "system",
          content:
            "Write a single polished image-generation prompt in English for fantasy concept art. Output only the prompt text."
        },
        {
          role: "user",
          content: JSON.stringify({
            subject_kind: input.subject.kind,
            title: input.subject.title,
            summary: input.subject.summary,
            details: input.subject.details
          })
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Provider request failed with status ${response.status}`);
  }

  const payload = await response.json();
  return typeof payload.choices?.[0]?.message?.content === "string"
    ? payload.choices[0].message.content
    : "";
}

async function generateImageAsset(input: {
  settings: Awaited<ReturnType<typeof loadSettings>>;
  worldRoot: string;
  worldId: string;
  input: {
    prompt: string;
    negative_prompt?: string;
    provider: "comfyui" | "openai-images";
  };
}): Promise<{ url: string }> {
  if (!input.settings) {
    throw new Error("Image generation settings are not configured.");
  }

  if (input.input.provider === "comfyui") {
    const image = await generateComfyUiImage({
      settings: input.settings,
      input: {
        prompt: input.input.prompt,
        negative_prompt: input.input.negative_prompt,
        provider: "comfyui"
      }
    });

    return persistGeneratedImageAsset({
      worldRoot: input.worldRoot,
      worldId: input.worldId,
      image
    });
  }

  if (input.input.provider === "openai-images") {
    const image = await generateOpenAiCompatibleImage({
      settings: input.settings,
      input: {
        prompt: input.input.prompt,
        negative_prompt: input.input.negative_prompt,
        provider: "openai-images"
      }
    });

    return persistGeneratedImageAsset({
      worldRoot: input.worldRoot,
      worldId: input.worldId,
      image
    });
  }

  throw new Error(`Unsupported image provider: ${input.input.provider}`);
}

async function generateComfyUiImage(input: {
  settings: NonNullable<Awaited<ReturnType<typeof loadSettings>>>;
  input: {
    prompt: string;
    negative_prompt?: string;
    provider: "comfyui";
  };
}): Promise<GeneratedImageAsset> {
  const targetUrl = input.settings.comfyui_url.trim();

  if (targetUrl.length === 0) {
    throw new Error("ComfyUI URL is not configured.");
  }

  const response = await fetch(targetUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      prompt: input.input.prompt,
      negative_prompt: input.input.negative_prompt || undefined
    })
  });

  if (!response.ok) {
    throw new Error(`ComfyUI request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as unknown;
  const resolvedUrl = extractComfyUiImageUrl(payload, targetUrl);

  if (resolvedUrl) {
    return materializeRemoteImageUrl(resolvedUrl);
  }

  throw new Error("ComfyUI returned no usable image URL.");
}

async function generateOpenAiCompatibleImage(input: {
  settings: NonNullable<Awaited<ReturnType<typeof loadSettings>>>;
  input: {
    prompt: string;
    negative_prompt?: string;
    provider: "openai-images";
  };
}): Promise<GeneratedImageAsset> {
  const baseUrl = resolveOpenAiImageEndpoint(
    input.settings.image_base_url,
    input.settings.baseUrl
  );
  const apiKey = input.settings.image_api_key || input.settings.apiKey;
  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: input.settings.image_model || undefined,
      prompt: input.input.prompt,
      negative_prompt: input.input.negative_prompt || undefined,
      response_format: "b64_json"
    })
  });

  if (!response.ok) {
    throw new Error(`Image provider request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: Array<{
      url?: string;
      b64_json?: string;
    }>;
  };
  const first = payload.data?.[0];

  if (typeof first?.b64_json === "string" && first.b64_json.length > 0) {
    return {
      bytes: Buffer.from(first.b64_json, "base64"),
      mimeType: "image/png"
    };
  }

  if (typeof first?.url === "string" && first.url.length > 0) {
    const resolvedUrl = resolveImageUrl(first.url, baseUrl);
    return materializeRemoteImageUrl(resolvedUrl);
  }

  throw new Error("Image provider returned no usable image URL.");
}

function resolveOpenAiImageEndpoint(imageBaseUrl: string | undefined, fallbackBaseUrl: string): string {
  const raw = (imageBaseUrl || fallbackBaseUrl).trim().replace(/\/$/, "");

  if (raw.endsWith("/images/generations")) {
    return raw;
  }

  return `${raw}/images/generations`;
}

function extractComfyUiImageUrl(payload: unknown, targetUrl: string): string | undefined {
  const record = toRecord(payload);
  const directUrl =
    readOptionalString(record.url) ?? readOptionalString(record.image_url);

  if (directUrl) {
    return resolveImageUrl(directUrl, targetUrl);
  }

  const imageGroups = [
    readArray(record.images),
    readArray(toRecord(record.output).images),
    readArray(toRecord(toRecord(record.output).output).images)
  ];

  for (const group of imageGroups) {
    for (const candidate of group) {
      if (typeof candidate === "string") {
        const directCandidate = readOptionalString(candidate);

        if (directCandidate) {
          return resolveImageUrl(directCandidate, targetUrl);
        }

        continue;
      }

      const imageRecord = toRecord(candidate);
      const explicitUrl =
        readOptionalString(imageRecord.url) ?? readOptionalString(imageRecord.image_url);

      if (explicitUrl) {
        return resolveImageUrl(explicitUrl, targetUrl);
      }

      const viewUrl = buildComfyUiViewUrl(imageRecord, targetUrl);

      if (viewUrl) {
        return viewUrl;
      }
    }
  }

  return undefined;
}

function buildComfyUiViewUrl(
  imageRecord: Record<string, unknown>,
  targetUrl: string
): string | undefined {
  const filename = readOptionalString(imageRecord.filename);

  if (!filename) {
    return undefined;
  }

  const url = new URL("/view", targetUrl);
  url.searchParams.set("filename", filename);

  const subfolder = readOptionalString(imageRecord.subfolder);
  const type = readOptionalString(imageRecord.type);

  if (subfolder) {
    url.searchParams.set("subfolder", subfolder);
  }

  if (type) {
    url.searchParams.set("type", type);
  }

  return url.toString();
}

function resolveImageUrl(value: string, baseUrl: string): string {
  const candidate = value.trim();

  if (candidate.length === 0) {
    return candidate;
  }

  if (
    candidate.startsWith("data:") ||
    candidate.startsWith("blob:") ||
    candidate.startsWith("http://") ||
    candidate.startsWith("https://")
  ) {
    return candidate;
  }

  if (looksLikeHostPath(candidate)) {
    return `https://${candidate.replace(/^\/+/, "")}`;
  }

  try {
    return new URL(candidate, baseUrl).toString();
  } catch {
    return candidate;
  }
}

function readOptionalString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function looksLikeHostPath(value: string): boolean {
  return /^[a-z0-9.-]+\.[a-z]{2,}(?:\/|$)/i.test(value);
}

async function materializeRemoteImageUrl(url: string): Promise<GeneratedImageAsset> {
  if (url.startsWith("data:")) {
    return decodeDataImageUrl(url);
  }

  if (!/^https?:\/\//i.test(url)) {
    throw new Error("Generated image URL is not accessible.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "follow"
    });

    if (!response.ok) {
      throw new Error(`Generated image download failed with status ${response.status}.`);
    }

    const contentLengthHeader = response.headers.get("content-length");
    const contentLength = contentLengthHeader ? Number(contentLengthHeader) : NaN;

    if (Number.isFinite(contentLength) && contentLength > 20 * 1024 * 1024) {
      throw new Error("Generated image is too large to inline.");
    }

    const arrayBuffer = await response.arrayBuffer();
    const mimeType = resolveImageMimeType(response.headers.get("content-type"), url, arrayBuffer);

    return {
      bytes: Buffer.from(arrayBuffer),
      mimeType
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("Generated image download timed out.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function persistGeneratedImageAsset(input: {
  worldRoot: string;
  worldId: string;
  image: GeneratedImageAsset;
}): Promise<{ url: string }> {
  const assetDirectory = join(input.worldRoot, "assets");
  const extension = extensionForMimeType(input.image.mimeType);
  const assetName = `${Date.now()}-${randomUUID()}${extension}`;

  await mkdir(assetDirectory, { recursive: true });
  await writeFile(join(assetDirectory, assetName), input.image.bytes);

  return {
    url: buildWorldAssetUrl(input.worldId, assetName)
  };
}

function buildWorldAssetUrl(worldId: string, assetName: string): string {
  return `/api/worlds/${encodeURIComponent(worldId)}/assets/${encodeURIComponent(assetName)}`;
}

function getWorldAssetPath(worldRoot: string, assetName: string): string {
  return join(worldRoot, "assets", assetName);
}

function isSafeAssetName(assetName: string): boolean {
  return assetName.length > 0 && basename(assetName) === assetName && !assetName.includes("..");
}

function resolveAssetMimeType(assetName: string): string {
  const normalized = assetName.toLowerCase();

  if (normalized.endsWith(".png")) {
    return "image/png";
  }

  if (normalized.endsWith(".jpg") || normalized.endsWith(".jpeg")) {
    return "image/jpeg";
  }

  if (normalized.endsWith(".gif")) {
    return "image/gif";
  }

  if (normalized.endsWith(".webp")) {
    return "image/webp";
  }

  if (normalized.endsWith(".svg")) {
    return "image/svg+xml";
  }

  return "application/octet-stream";
}

function extensionForMimeType(mimeType: string): string {
  const normalized = mimeType.toLowerCase();

  if (normalized === "image/png") {
    return ".png";
  }

  if (normalized === "image/jpeg") {
    return ".jpg";
  }

  if (normalized === "image/gif") {
    return ".gif";
  }

  if (normalized === "image/webp") {
    return ".webp";
  }

  if (normalized === "image/svg+xml") {
    return ".svg";
  }

  return ".bin";
}

function decodeDataImageUrl(url: string): GeneratedImageAsset {
  const match = /^data:([^;,]+);base64,(.+)$/i.exec(url);

  if (!match) {
    throw new Error("Unsupported generated image data URL.");
  }

  return {
    bytes: Buffer.from(match[2], "base64"),
    mimeType: match[1].toLowerCase()
  };
}

function resolveImageMimeType(
  headerValue: string | null,
  url: string,
  data: ArrayBuffer
): string {
  const normalizedHeader = headerValue?.split(";")[0]?.trim().toLowerCase();

  if (normalizedHeader?.startsWith("image/")) {
    return normalizedHeader;
  }

  const bytes = new Uint8Array(data);

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png";
  }

  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46
  ) {
    return "image/gif";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  const pathname = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();

  if (pathname.endsWith(".png")) {
    return "image/png";
  }

  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) {
    return "image/jpeg";
  }

  if (pathname.endsWith(".gif")) {
    return "image/gif";
  }

  if (pathname.endsWith(".webp")) {
    return "image/webp";
  }

  return "image/png";
}

function buildLocalImagePrompt(subject: {
  kind: "card" | "character";
  title: string;
  summary: string;
  details: string[];
}): string {
  const core = [
    subject.kind === "character" ? "fantasy character portrait" : "fantasy concept art",
    subject.title,
    subject.summary
  ]
    .filter((entry) => entry.trim().length > 0)
    .join(", ");
  const extra = subject.details
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, 6)
    .join(", ");

  return [
    core,
    extra,
    "highly detailed",
    "cinematic lighting",
    "rich materials",
    "clean composition",
    "story-focused fantasy illustration"
  ]
    .filter((entry) => entry.trim().length > 0)
    .join(", ");
}

function collectCardImagePromptDetails(card: Awaited<ReturnType<typeof listCards>>[number]): string[] {
  const fields = toRecord(card.fields);

  return [
    `type: ${card.type}`,
    card.tags.length > 0 ? `tags: ${card.tags.join(", ")}` : "",
    stringifyField(fields.category),
    stringifyField(fields.rarity),
    stringifyField(fields.material),
    stringifyField(fields.origin),
    stringifyField(fields.habitat),
    stringifyField(fields.traits),
    stringifyField(fields.uses),
    stringifyField(fields.lore),
    stringifyField(fields.function_desc)
  ].filter((entry) => entry.length > 0);
}

function collectCharacterImagePromptDetails(character: CharacterProfile): string[] {
  return [
    character.basics.race_or_type,
    character.basics.identity,
    character.appearance.description,
    character.appearance.body_shape,
    character.appearance.outfit,
    character.appearance.habits,
    character.current_state.current_situation,
    character.background.current_position_origin,
    character.personality.traits.join(", "),
    character.appearance.signature_items.join(", ")
  ].filter((entry) => entry.trim().length > 0);
}

function toRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function stringifyField(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === "string").join(", ").trim();
  }

  return "";
}

function parseDialogueListLimit(value: string | undefined): number | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed)) {
    return undefined;
  }

  return Math.max(1, Math.min(parsed, 100));
}

function createStarterMap(worldId: string, input: CreateMapInput): Omit<WorldMap, "updated_at"> {
  const title = input.title.trim();

  if (title.length === 0) {
    throw new Error("Map title is required.");
  }

  const seed = input.seed ?? Math.floor(Math.random() * 1_000_000_000);
  const viewport = input.viewport ?? { width: 1600, height: 900 };
  const baseId = slugifyTitle(title) || "map";
  const mapId = `${baseId}-${randomUUID().slice(0, 8)}`;

  return {
    id: mapId,
    world_id: worldId,
    title,
    seed,
    style: input.style ?? "parchment",
    viewport,
    landmasses: [],
    river_layer: {
      stamps: []
    },
    regions: [],
    markers: [],
    settlements: [],
    resources: [],
    labels: [
      {
        id: `${mapId}-label`,
        text: title,
        x: Math.round(viewport.width * 0.44),
        y: Math.round(viewport.height * 0.47)
      }
    ],
    assets: []
  };
}

function slugifyTitle(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function suggestMapNames(input: {
  worldTitle: string;
  map: WorldMap;
  input: SuggestMapNamesInput;
  settings: Awaited<ReturnType<typeof loadSettings>>;
}): Promise<string[]> {
  const count = Math.max(3, Math.min(input.input.count ?? 6, 12));

  if (input.settings?.provider === "openai-compatible") {
    try {
      return await suggestMapNamesWithProvider({
        baseUrl: input.settings.baseUrl,
        apiKey: input.settings.apiKey,
        model: input.settings.model,
        worldTitle: input.worldTitle,
        map: input.map,
        input: input.input,
        count
      });
    } catch {
      // Fall back to local inspiration when the provider request fails.
    }
  }

  return suggestMapNamesLocally({
    worldTitle: input.worldTitle,
    map: input.map,
    input: input.input,
    count
  });
}

async function suggestMapNamesWithProvider(input: {
  baseUrl: string;
  apiKey: string;
  model: string;
  worldTitle: string;
  map: WorldMap;
  input: SuggestMapNamesInput;
  count: number;
}): Promise<string[]> {
  const response = await fetch(`${input.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`
    },
    body: JSON.stringify({
      model: input.model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Return JSON with a names array. Generate evocative fantasy map names that are concise and usable on a map."
        },
        {
          role: "user",
          content: JSON.stringify({
            world_title: input.worldTitle,
            map_title: input.map.title,
            seed: input.map.seed,
            target: input.input.target,
            marker_kind: input.input.marker_kind,
            context: input.input.context ?? "",
            count: input.count
          })
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Provider request failed with status ${response.status}`);
  }

  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content) as { names?: unknown };

  if (!Array.isArray(parsed.names)) {
    return [];
  }

  return parsed.names
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .slice(0, input.count);
}

function suggestMapNamesLocally(input: {
  worldTitle: string;
  map: WorldMap;
  input: SuggestMapNamesInput;
  count: number;
}): string[] {
  const adjectives = [
    "Amber",
    "Ashen",
    "Cinder",
    "Glass",
    "Golden",
    "Hollow",
    "Ivory",
    "Mist",
    "Moon",
    "Storm",
    "Sunken",
    "Verdant"
  ];
  const terrainNouns =
    input.input.target === "marker"
      ? markerNounsForKind(input.input.marker_kind)
      : input.input.target === "settlement"
        ? ["Harbor", "Gate", "Hold", "Watch", "Cross", "Ford"]
        : input.input.target === "resource"
          ? ["Mine", "Quarry", "Grove", "Field", "Vault", "Camp"]
      : input.input.target === "label"
        ? ["Reach", "March", "Coast", "Bay", "Wilds", "Frontier"]
        : ["Atlas", "Chart", "Map", "Survey", "Codex", "Chronicle"];
  const suffixes = [
    "Reach",
    "Harbor",
    "Vale",
    "Haven",
    "Crown",
    "Spire",
    "Depths",
    "March",
    "Hollow",
    "Crossing"
  ];

  const base = [input.worldTitle, input.map.title, input.input.context ?? ""].join(" ").toLowerCase();
  const seed = Math.abs(hashString(`${base}:${input.map.seed}:${input.input.target}`));
  const results: string[] = [];

  for (let index = 0; index < input.count * 3 && results.length < input.count; index += 1) {
    const adjective = adjectives[(seed + index) % adjectives.length];
    const noun = terrainNouns[(seed * 3 + index) % terrainNouns.length];
    const suffix = suffixes[(seed * 5 + index) % suffixes.length];
    const candidate =
      input.input.target === "map" ? `${adjective} ${noun}` : `${adjective} ${suffix}`;

    if (!results.includes(candidate)) {
      results.push(candidate);
    }

    const alternate = `${noun} of ${suffix}`;

    if (!results.includes(alternate) && results.length < input.count) {
      results.push(alternate);
    }
  }

  return results.slice(0, input.count);
}

function markerNounsForKind(kind: SuggestMapNamesInput["marker_kind"]): string[] {
  if (kind === "mountain") {
    return ["Mount", "Peak", "Spine", "Crown", "Ridge", "Horn"];
  }

  if (kind === "port") {
    return ["Harbor", "Quay", "Anchorage", "Port", "Sound", "Moor"];
  }

  if (kind === "ruin") {
    return ["Ruin", "Vault", "Keep", "Temple", "Cairn", "Remnant"];
  }

  if (kind === "landmark") {
    return ["Spire", "Arch", "Stone", "Gate", "Pillar", "Crown"];
  }

  return ["City", "Hold", "Watch", "Gate", "Bastion", "Haven"];
}

function hashString(value: string): number {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }

  return hash;
}

async function generateMapFeatures(input: {
  worldTitle: string;
  map: WorldMap;
  input: GenerateMapFeaturesInput;
  settings: Awaited<ReturnType<typeof loadSettings>>;
}): Promise<{
  markers: WorldMap["markers"];
  settlements: WorldMap["settlements"];
  resources: WorldMap["resources"];
  labels: WorldMap["labels"];
}> {
  const count = Math.max(2, Math.min(input.input.count ?? 5, 12));

  if (input.settings?.provider === "openai-compatible") {
    try {
      return await generateMapFeaturesWithProvider({
        baseUrl: input.settings.baseUrl,
        apiKey: input.settings.apiKey,
        model: input.settings.model,
        worldTitle: input.worldTitle,
        map: input.map,
        input: input.input,
        count
      });
    } catch {
      // Fall back to local generation when the provider request fails.
    }
  }

  return generateMapFeaturesLocally({
    worldTitle: input.worldTitle,
    map: input.map,
    input: input.input,
    count
  });
}

async function generateMapFeaturesWithProvider(input: {
  baseUrl: string;
  apiKey: string;
  model: string;
  worldTitle: string;
  map: WorldMap;
  input: GenerateMapFeaturesInput;
  count: number;
}): Promise<{
  markers: WorldMap["markers"];
  settlements: WorldMap["settlements"];
  resources: WorldMap["resources"];
  labels: WorldMap["labels"];
}> {
  const response = await fetch(`${input.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey}`
    },
    body: JSON.stringify({
      model: input.model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "Return JSON with markers, settlements, resources, and labels arrays for a fantasy map. Keep positions inside the viewport. Mountains go in markers with kind mountain. Cities go in settlements and labels should match placed feature names."
        },
        {
          role: "user",
          content: JSON.stringify({
            world_title: input.worldTitle,
            map_title: input.map.title,
            seed: input.map.seed,
            feature: input.input.feature,
            count: input.count,
            context: input.input.context ?? "",
            viewport: input.map.viewport,
            regions: input.map.regions,
            rivers: input.map.rivers,
            existing_markers: input.map.markers,
            existing_settlements: input.map.settlements,
            existing_resources: input.map.resources,
            existing_labels: input.map.labels
          })
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Provider request failed with status ${response.status}`);
  }

  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(content) as {
    markers?: unknown;
    settlements?: unknown;
    resources?: unknown;
    labels?: unknown;
  };
  const existingIds = new Set([
    ...input.map.markers.map((marker) => marker.id),
    ...input.map.settlements.map((settlement) => settlement.id),
    ...input.map.resources.map((resource) => resource.id),
    ...input.map.labels.map((label) => label.id)
  ]);
  const featureIdMap = new Map<string, string>();
  const markers =
    input.input.feature === "mountains"
      ? normalizeGeneratedMarkers(
          parsed.markers,
          "mountain",
          input.map.id,
          existingIds,
          featureIdMap
        )
      : [];
  const settlements =
    input.input.feature === "cities"
      ? normalizeGeneratedSettlements(
          parsed.settlements ?? parsed.markers,
          "city",
          input.map.id,
          existingIds,
          featureIdMap
        )
      : [];
  const labels = normalizeGeneratedLabels(
    parsed.labels,
    input.input.feature === "mountains" ? markers : settlements,
    input.map.id,
    existingIds,
    featureIdMap
  );

  return {
    markers: markers.slice(0, input.count),
    settlements: settlements.slice(0, input.count),
    resources: [],
    labels: labels.slice(0, input.count)
  };
}

function generateMapFeaturesLocally(input: {
  worldTitle: string;
  map: WorldMap;
  input: GenerateMapFeaturesInput;
  count: number;
}): {
  markers: WorldMap["markers"];
  settlements: WorldMap["settlements"];
  resources: WorldMap["resources"];
  labels: WorldMap["labels"];
} {
  const seed = Math.abs(
    hashString(`${input.worldTitle}:${input.map.title}:${input.map.seed}:${input.input.feature}`)
  );
  const bounds = getFeatureBounds(input.map);
  const existingIds = new Set([
    ...input.map.markers.map((marker) => marker.id),
    ...input.map.settlements.map((settlement) => settlement.id),
    ...input.map.resources.map((resource) => resource.id),
    ...input.map.labels.map((label) => label.id)
  ]);
  const markers: WorldMap["markers"] = [];
  const settlements: WorldMap["settlements"] = [];
  const labels: WorldMap["labels"] = [];

  for (let index = 0; index < input.count; index += 1) {
    const xRatio =
      input.input.feature === "mountains"
        ? 0.18 + ((seed + index * 17) % 54) / 100
        : 0.22 + ((seed + index * 13) % 58) / 100;
    const yRatio =
      input.input.feature === "mountains"
        ? 0.18 + ((seed + index * 11) % 30) / 100
        : 0.46 + ((seed + index * 19) % 24) / 100;
    const x = Math.round(bounds.minX + (bounds.maxX - bounds.minX) * Math.min(xRatio, 0.92));
    const y = Math.round(bounds.minY + (bounds.maxY - bounds.minY) * Math.min(yRatio, 0.92));
    const name =
      input.input.feature === "mountains"
        ? buildMountainName(seed, index)
        : buildCityName(seed, index);
    const featureKind = input.input.feature === "mountains" ? "mountain" : "city";
    const featureId = makeUniqueId(
      existingIds,
      `${input.map.id}-${featureKind}-${slugifyTitle(name) || index}`
    );

    if (input.input.feature === "mountains") {
      markers.push({
        id: featureId,
        kind: "mountain",
        x,
        y,
        name
      });
    } else {
      settlements.push({
        id: featureId,
        kind: "city",
        x,
        y,
        name
      });
    }

    labels.push({
      id: makeUniqueId(existingIds, `${featureId}-label`),
      text: name,
      x: x + 14,
      y: y - (input.input.feature === "mountains" ? 14 : 18),
      target_id: featureId
    });
  }

  return {
    markers,
    settlements,
    resources: [],
    labels
  };
}

function normalizeGeneratedMarkers(
  value: unknown,
  kind: "mountain",
  mapId: string,
  existingIds: Set<string>,
  markerIdMap: Map<string, string>
): WorldMap["markers"] {
  if (!Array.isArray(value)) {
    return [];
  }

  const markers: WorldMap["markers"] = [];

  value.forEach((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      return;
    }

    const record = entry as Record<string, unknown>;
    const x = Number(record.x);
    const y = Number(record.y);
    const name =
      typeof record.name === "string"
        ? record.name.trim()
        : typeof record.label === "string"
          ? record.label.trim()
          : "";

    if (!Number.isFinite(x) || !Number.isFinite(y) || name.length === 0) {
      return;
    }

    const sourceId =
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id.trim()
        : `${mapId}-${kind}-${index + 1}`;
    const markerId = makeUniqueId(existingIds, sourceId);
    markerIdMap.set(sourceId, markerId);

    markers.push({
      id: markerId,
      kind,
      x: Math.round(x),
      y: Math.round(y),
      name
    });
  });

  return markers;
}

function normalizeGeneratedSettlements(
  value: unknown,
  kind: WorldMap["settlements"][number]["kind"],
  mapId: string,
  existingIds: Set<string>,
  featureIdMap: Map<string, string>
): WorldMap["settlements"] {
  if (!Array.isArray(value)) {
    return [];
  }

  const settlements: WorldMap["settlements"] = [];

  value.forEach((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      return;
    }

    const record = entry as Record<string, unknown>;
    const x = Number(record.x);
    const y = Number(record.y);
    const name =
      typeof record.name === "string"
        ? record.name.trim()
        : typeof record.label === "string"
          ? record.label.trim()
          : "";

    if (!Number.isFinite(x) || !Number.isFinite(y) || name.length === 0) {
      return;
    }

    const rawKind = typeof record.kind === "string" ? record.kind.trim() : "";
    const settlementKind =
      rawKind === "town" || rawKind === "village" || rawKind === "port" ? rawKind : kind;
    const sourceId =
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id.trim()
        : `${mapId}-${settlementKind}-${index + 1}`;
    const settlementId = makeUniqueId(existingIds, sourceId);
    featureIdMap.set(sourceId, settlementId);

    settlements.push({
      id: settlementId,
      kind: settlementKind,
      x: Math.round(x),
      y: Math.round(y),
      name
    });
  });

  return settlements;
}

function normalizeGeneratedLabels(
  value: unknown,
  targets: Array<{
    id: string;
    x: number;
    y: number;
    name?: string;
    kind: string;
  }>,
  mapId: string,
  existingIds: Set<string>,
  markerIdMap: Map<string, string>
): WorldMap["labels"] {
  if (Array.isArray(value)) {
    const labels: WorldMap["labels"] = [];

    value.forEach((entry, index) => {
      if (typeof entry !== "object" || entry === null) {
        return;
      }

      const record = entry as Record<string, unknown>;
      const text = typeof record.text === "string" ? record.text.trim() : "";
      const x = Number(record.x);
      const y = Number(record.y);

      if (text.length === 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
        return;
      }

      const sourceId =
        typeof record.id === "string" && record.id.trim().length > 0
          ? record.id.trim()
          : `${mapId}-label-${index + 1}`;
      const sourceTargetId =
        typeof record.target_id === "string" && record.target_id.trim().length > 0
          ? record.target_id.trim()
          : undefined;
      const targetId = sourceTargetId
        ? markerIdMap.get(sourceTargetId) ?? sourceTargetId
        : targets[index]?.id;

      labels.push({
        id: makeUniqueId(existingIds, sourceId),
        text,
        x: Math.round(x),
        y: Math.round(y),
        ...(targetId ? { target_id: targetId } : {})
      });
    });

    if (labels.length > 0) {
      return labels;
    }
  }

  return targets.map((target) => ({
    id: makeUniqueId(existingIds, `${target.id}-label`),
    text: target.name ?? target.kind,
    x: target.x + 14,
    y: target.y - (target.kind === "mountain" ? 14 : 18),
    target_id: target.id
  }));
}

function getFeatureBounds(
  map: WorldMap
): { minX: number; minY: number; maxX: number; maxY: number } {
  const filledPoints: Array<[number, number]> = [];

  for (const region of map.regions) {
    const grid = region.grid;

    if (!grid) {
      continue;
    }

    for (let row = 0; row < grid.height; row += 1) {
      for (let column = 0; column < grid.width; column += 1) {
        if (grid.cells[row * grid.width + column] !== 1) {
          continue;
        }

        filledPoints.push([
          grid.origin_x + column * grid.cell_size + grid.cell_size / 2,
          grid.origin_y + row * grid.cell_size + grid.cell_size / 2
        ]);
      }
    }
  }

  if (filledPoints.length === 0) {
    return {
      minX: 120,
      minY: 120,
      maxX: map.viewport.width - 120,
      maxY: map.viewport.height - 120
    };
  }

  return {
    minX: Math.min(...filledPoints.map(([x]) => x)),
    minY: Math.min(...filledPoints.map(([, y]) => y)),
    maxX: Math.max(...filledPoints.map(([x]) => x)),
    maxY: Math.max(...filledPoints.map(([, y]) => y))
  };
}

function buildMountainName(seed: number, index: number): string {
  const prefixes = ["Ash", "Storm", "Iron", "Moon", "Frost", "High", "Black", "Sun"];
  const suffixes = ["Spine", "Crown", "Teeth", "Peak", "Ridge", "Horn", "Range", "Climb"];
  return `${prefixes[(seed + index * 5) % prefixes.length]} ${suffixes[(seed + index * 7) % suffixes.length]}`;
}

function buildCityName(seed: number, index: number): string {
  const prefixes = ["Glass", "Iron", "Salt", "Moon", "Gale", "Amber", "Stone", "Mist"];
  const suffixes = ["Harbor", "Gate", "Cross", "Haven", "Watch", "Hold", "Ford", "Port"];
  return `${prefixes[(seed + index * 3) % prefixes.length]} ${suffixes[(seed + index * 11) % suffixes.length]}`;
}

function makeUniqueId(existingIds: Set<string>, base: string): string {
  let next = base;
  let index = 1;

  while (existingIds.has(next)) {
    index += 1;
    next = `${base}-${index}`;
  }

  existingIds.add(next);
  return next;
}
