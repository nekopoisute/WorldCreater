import type {
  AiSkillEntity,
  CharacterProfile,
  PackGraphDocument,
  PackGraphEdge,
  PackGraphNode,
  StoryPackExecutionInput,
  TimelineEntry,
  WorldCard
} from "@world/domain";
import { storyPackExecutionInputSchema } from "@world/domain";

type ResolvePackGraphInput = {
  graph: PackGraphDocument;
  outputNodeId: string;
  aiSkillId: string;
  characters: CharacterProfile[];
  cards: WorldCard[];
  timelines: TimelineEntry[];
  aiSkills: AiSkillEntity[];
};

const legacyReferenceKindMap = {
  "character-ref": "character",
  "region-ref": "region",
  "timeline-ref": "timeline",
  "event-ref": "event",
  "faction-ref": "faction",
  "ai-skill-ref": "ai-skill"
} as const;

const referenceEdgeTypeMap = {
  character: "character-ref",
  region: "region-ref",
  timeline: "timeline-ref",
  event: "event-ref",
  faction: "faction-ref",
  "ai-skill": "ai-skill-ref"
} as const;

const supportedEdges = new Set([
  "dimension-root->character-ref",
  "dimension-root->region-ref",
  "dimension-root->timeline-ref",
  "dimension-root->event-ref",
  "dimension-root->faction-ref",
  "region-ref->character-ref",
  "region-ref->event-ref",
  "timeline-ref->character-ref",
  "timeline-ref->event-ref",
  "faction-ref->character-ref",
  "faction-ref->event-ref",
  "character-ref->pack-output",
  "region-ref->pack-output",
  "timeline-ref->pack-output",
  "event-ref->pack-output",
  "faction-ref->pack-output",
  "pack-output->ai-skill-ref"
]);

function normalizeReferenceNode(node: PackGraphNode): PackGraphNode {
  if (node.type === "reference-node") {
    return node;
  }

  const referenceKind =
    legacyReferenceKindMap[node.type as keyof typeof legacyReferenceKindMap];

  if (!referenceKind) {
    return node;
  }

  return {
    ...node,
    type: "reference-node",
    ui: {
      ...node.ui,
      reference_kind: referenceKind
    }
  };
}

function getReferenceKind(node: PackGraphNode): keyof typeof referenceEdgeTypeMap | null {
  const normalizedNode = normalizeReferenceNode(node);

  if (normalizedNode.type !== "reference-node") {
    return null;
  }

  const referenceKind = normalizedNode.ui.reference_kind;

  if (
    referenceKind === "character" ||
    referenceKind === "region" ||
    referenceKind === "timeline" ||
    referenceKind === "event" ||
    referenceKind === "faction" ||
    referenceKind === "ai-skill"
  ) {
    return referenceKind;
  }

  return null;
}

function getEdgeType(node: PackGraphNode): string | null {
  if (node.type === "dimension-root" || node.type === "pack-output") {
    return node.type;
  }

  const referenceKind = getReferenceKind(node);

  if (!referenceKind) {
    return legacyReferenceKindMap[node.type as keyof typeof legacyReferenceKindMap] ? node.type : null;
  }

  return referenceEdgeTypeMap[referenceKind];
}

function isSupportedEdge(fromNode: PackGraphNode, toNode: PackGraphNode): boolean {
  const fromType = getEdgeType(fromNode);
  const toType = getEdgeType(toNode);

  if (!fromType || !toType) {
    return false;
  }

  return supportedEdges.has(`${fromType}->${toType}`);
}

function getNodeById(graph: PackGraphDocument, nodeId: string): PackGraphNode {
  const node = graph.nodes.find((entry) => entry.id === nodeId);

  if (!node) {
    throw new Error(`Pack graph node not found: ${nodeId}`);
  }

  return node;
}

function getUsableIncomingEdges(
  graph: PackGraphDocument,
  nodeId: string
): PackGraphEdge[] {
  return graph.edges.filter((edge) => {
    if (edge.to !== nodeId || edge.validation_state === "ignored") {
      return false;
    }

    const fromNode = graph.nodes.find((entry) => entry.id === edge.from);
    const toNode = graph.nodes.find((entry) => entry.id === edge.to);

    if (!fromNode || !toNode) {
      return false;
    }

    return isSupportedEdge(fromNode, toNode);
  });
}

function collectUpstreamNodeIds(graph: PackGraphDocument, outputNodeId: string): Set<string> {
  const visited = new Set<string>();
  const queue = [outputNodeId];

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (!currentId || visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    for (const edge of getUsableIncomingEdges(graph, currentId)) {
      if (!visited.has(edge.from)) {
        queue.push(edge.from);
      }
    }
  }

  return visited;
}

function readDimensions(node: PackGraphNode | undefined): Record<string, string> {
  const dimensions = node?.ui.dimensions;

  if (typeof dimensions !== "object" || dimensions === null) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(dimensions).filter((entry): entry is [string, string] => {
      return typeof entry[1] === "string";
    })
  );
}

function unique(value: string, index: number, values: string[]): boolean {
  return values.indexOf(value) === index;
}

function assertAllExist(
  ids: string[],
  availableIds: Set<string>,
  label: string
): void {
  for (const id of ids) {
    if (!availableIds.has(id)) {
      throw new Error(`${label} not found: ${id}`);
    }
  }
}

export function resolvePackGraph(input: ResolvePackGraphInput): StoryPackExecutionInput {
  const outputNode = getNodeById(input.graph, input.outputNodeId);

  if (outputNode.type !== "pack-output") {
    throw new Error(`Node is not a pack output: ${input.outputNodeId}`);
  }

  const skillNode = input.graph.nodes.find(
    (node) => getReferenceKind(node) === "ai-skill" && node.ref_id === input.aiSkillId
  );

  if (!skillNode) {
    throw new Error(`AI skill node not found in graph: ${input.aiSkillId}`);
  }

  const outputToSkillEdge = input.graph.edges.find(
    (edge) =>
      edge.from === input.outputNodeId &&
      edge.to === skillNode.id &&
      edge.validation_state !== "ignored" &&
      isSupportedEdge(outputNode, skillNode)
  );

  if (!outputToSkillEdge) {
    throw new Error(
      `AI skill ${input.aiSkillId} is not connected to output ${input.outputNodeId}.`
    );
  }

  const reachableNodeIds = collectUpstreamNodeIds(input.graph, input.outputNodeId);
  const nodes = input.graph.nodes.filter((node) => reachableNodeIds.has(node.id));
  const rootNode = nodes.find((node) => node.type === "dimension-root");

  const character_ids = nodes
    .filter((node) => getReferenceKind(node) === "character" && node.ref_id)
    .map((node) => node.ref_id as string)
    .filter(unique);
  const region_ids = nodes
    .filter((node) => getReferenceKind(node) === "region" && node.ref_id)
    .map((node) => node.ref_id as string)
    .filter(unique);
  const timeline_ids = nodes
    .filter((node) => getReferenceKind(node) === "timeline" && node.ref_id)
    .map((node) => node.ref_id as string)
    .filter(unique);
  const event_ids = nodes
    .filter((node) => getReferenceKind(node) === "event" && node.ref_id)
    .map((node) => node.ref_id as string)
    .filter(unique);
  const faction_ids = nodes
    .filter((node) => getReferenceKind(node) === "faction" && node.ref_id)
    .map((node) => node.ref_id as string)
    .filter(unique);

  if (character_ids.length === 0) {
    throw new Error("Pack output requires at least one character.");
  }

  if (region_ids.length === 0) {
    throw new Error("Pack output requires at least one region or map.");
  }

  if (timeline_ids.length === 0 && event_ids.length === 0) {
    throw new Error("Pack output requires at least one timeline or event.");
  }

  const charactersById = new Set(input.characters.map((entry) => entry.id));
  const regionsById = new Set(
    input.cards.filter((entry) => entry.type === "region").map((entry) => entry.id)
  );
  const timelinesById = new Set(input.timelines.map((entry) => entry.id));
  const eventsById = new Set(
    input.cards.filter((entry) => entry.type === "event").map((entry) => entry.id)
  );
  const factionsById = new Set(
    input.cards.filter((entry) => entry.type === "faction").map((entry) => entry.id)
  );
  const aiSkillsById = new Set(input.aiSkills.map((entry) => entry.id));

  assertAllExist(character_ids, charactersById, "Character");
  assertAllExist(region_ids, regionsById, "Region");
  assertAllExist(timeline_ids, timelinesById, "Timeline");
  assertAllExist(event_ids, eventsById, "Event");
  assertAllExist(faction_ids, factionsById, "Faction");
  assertAllExist([input.aiSkillId], aiSkillsById, "AI skill");

  return storyPackExecutionInputSchema.parse({
    graph_id: input.graph.id,
    output_node_id: input.outputNodeId,
    dimensions: readDimensions(rootNode),
    character_ids,
    region_ids,
    timeline_ids,
    event_ids,
    faction_ids,
    ai_skill_id: input.aiSkillId,
    resolved_entities: {
      characters: input.characters.filter((entry) => character_ids.includes(entry.id)),
      regions: input.cards.filter(
        (entry) => entry.type === "region" && region_ids.includes(entry.id)
      ),
      timelines: input.timelines.filter((entry) => timeline_ids.includes(entry.id)),
      events: input.cards.filter(
        (entry) => entry.type === "event" && event_ids.includes(entry.id)
      ),
      factions: input.cards.filter(
        (entry) => entry.type === "faction" && faction_ids.includes(entry.id)
      ),
      ai_skill:
        input.aiSkills.find((entry) => entry.id === input.aiSkillId) ?? null
    },
    warnings: []
  });
}
