import type {
  PackGraphEdgeRecord,
  PackGraphNodeRecord,
  PackGraphRecord,
  PackGraphReferenceKind
} from "./api-client";

let graphCounter = 1;
let nodeCounter = 1;
let edgeCounter = 1;

const legacyReferenceKindMap = {
  "character-ref": "character",
  "region-ref": "region",
  "timeline-ref": "timeline",
  "event-ref": "event",
  "faction-ref": "faction",
  "ai-skill-ref": "ai-skill"
} as const;

const referenceKindNodeTypeMap = {
  character: "character-ref",
  region: "region-ref",
  timeline: "timeline-ref",
  event: "event-ref",
  faction: "faction-ref",
  "ai-skill": "ai-skill-ref"
} as const;

const referenceKindLabelMap: Record<PackGraphReferenceKind, string> = {
  character: "人物节点",
  region: "地区节点",
  timeline: "时间线节点",
  event: "事件节点",
  faction: "势力节点",
  "ai-skill": "AI 技能节点"
};

function nextGraphId(): string {
  const id = `pack-graph-${graphCounter}`;
  graphCounter += 1;
  return id;
}

function nextNodeId(prefix: string): string {
  const id = `${prefix}-${nodeCounter}`;
  nodeCounter += 1;
  return id;
}

function nextEdgeId(): string {
  const id = `edge-${edgeCounter}`;
  edgeCounter += 1;
  return id;
}

function isReferenceKind(value: unknown): value is PackGraphReferenceKind {
  return (
    value === "character" ||
    value === "region" ||
    value === "timeline" ||
    value === "event" ||
    value === "faction" ||
    value === "ai-skill"
  );
}

function readText(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getLegacyReferenceKind(
  nodeType: PackGraphNodeRecord["type"]
): PackGraphReferenceKind | null {
  return legacyReferenceKindMap[nodeType as keyof typeof legacyReferenceKindMap] ?? null;
}

function getEdgeType(node: PackGraphNodeRecord): string | null {
  if (node.type === "dimension-root" || node.type === "pack-output") {
    return node.type;
  }

  const referenceKind = getReferenceKind(node);

  if (!referenceKind) {
    return null;
  }

  return referenceKindNodeTypeMap[referenceKind];
}

export function createBlankPackGraph(): PackGraphRecord {
  const rootId = "dimension-root-1";
  const outputId = "pack-output-1";

  return {
    id: nextGraphId(),
    title: "未命名剧情图",
    status: "draft",
    root_node_id: rootId,
    output_node_id: outputId,
    nodes: [
      {
        id: rootId,
        type: "dimension-root",
        position: { x: 80, y: 220 },
        ref_id: null,
        ui: {
          title: "二十五维度",
          dimensions: {
            worldview: "active",
            conflict: "active"
          }
        }
      },
      {
        id: outputId,
        type: "pack-output",
        position: { x: 760, y: 220 },
        ref_id: null,
        ui: {
          title: "卡包输出"
        }
      }
    ],
    edges: [],
    viewport: { x: 0, y: 0, zoom: 1 }
  };
}

export function normalizePackGraphNode(node: PackGraphNodeRecord): PackGraphNodeRecord {
  if (node.type === "reference-node") {
    return node;
  }

  const referenceKind = getLegacyReferenceKind(node.type);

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

export function normalizePackGraph(graph: PackGraphRecord): PackGraphRecord {
  return {
    ...graph,
    nodes: graph.nodes.map(normalizePackGraphNode)
  };
}

export function getReferenceKind(node: PackGraphNodeRecord): PackGraphReferenceKind | null {
  if (node.type === "reference-node" && isReferenceKind(node.ui.reference_kind)) {
    return node.ui.reference_kind;
  }

  return getLegacyReferenceKind(node.type);
}

export function getNodeTypeLabel(type: PackGraphNodeRecord["type"]): string {
  switch (type) {
    case "dimension-root":
      return "二十五维度";
    case "pack-output":
      return "卡包输出";
    case "reference-node":
      return "引用节点";
    case "character-ref":
      return "人物节点";
    case "region-ref":
      return "地区节点";
    case "timeline-ref":
      return "时间线节点";
    case "event-ref":
      return "事件节点";
    case "faction-ref":
      return "势力节点";
    case "ai-skill-ref":
      return "AI 技能节点";
  }
}

export function getNodeKindLabel(node: PackGraphNodeRecord): string {
  if (node.type === "dimension-root" || node.type === "pack-output") {
    return getNodeTypeLabel(node.type);
  }

  const referenceKind = getReferenceKind(node);
  return referenceKind ? referenceKindLabelMap[referenceKind] : getNodeTypeLabel(node.type);
}

export function validateEdge(
  fromNode: PackGraphNodeRecord,
  toNode: PackGraphNodeRecord
): PackGraphEdgeRecord["validation_state"] {
  const fromType = getEdgeType(fromNode);
  const toType = getEdgeType(toNode);

  if (!fromType || !toType) {
    return "warning";
  }

  const key = `${fromType}->${toType}`;

  if (
    new Set([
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
    ]).has(key)
  ) {
    return "valid";
  }

  return "warning";
}

function hasEdge(graph: PackGraphRecord, from: string, to: string): boolean {
  return graph.edges.some((edge) => edge.from === from && edge.to === to);
}

function getNodeById(graph: PackGraphRecord, nodeId: string): PackGraphNodeRecord | null {
  return graph.nodes.find((entry) => entry.id === nodeId) ?? null;
}

export function autoWireNode(graph: PackGraphRecord, node: PackGraphNodeRecord): PackGraphRecord {
  const edges = [...graph.edges];
  const referenceKind = getReferenceKind(node);
  const rootNode = getNodeById(graph, graph.root_node_id);
  const outputNode = getNodeById(graph, graph.output_node_id);

  if (!rootNode || !outputNode) {
    return graph;
  }

  if (
    referenceKind &&
    referenceKind !== "ai-skill" &&
    !hasEdge(graph, graph.root_node_id, node.id)
  ) {
    edges.push({
      id: nextEdgeId(),
      from: graph.root_node_id,
      to: node.id,
      kind: "default",
      validation_state: validateEdge(rootNode, node)
    });
  }

  if (
    referenceKind &&
    referenceKind !== "ai-skill" &&
    !hasEdge(graph, node.id, graph.output_node_id)
  ) {
    edges.push({
      id: nextEdgeId(),
      from: node.id,
      to: graph.output_node_id,
      kind: "default",
      validation_state: validateEdge(node, outputNode)
    });
  }

  if (referenceKind === "ai-skill" && !hasEdge(graph, graph.output_node_id, node.id)) {
    edges.push({
      id: nextEdgeId(),
      from: graph.output_node_id,
      to: node.id,
      kind: "default",
      validation_state: validateEdge(outputNode, node)
    });
  }

  return {
    ...graph,
    edges
  };
}

export function insertReferenceNode(
  graph: PackGraphRecord,
  input: {
    referenceKind: PackGraphReferenceKind;
  }
): PackGraphRecord {
  const normalizedGraph = normalizePackGraph(graph);
  const node: PackGraphNodeRecord = {
    id: nextNodeId("reference-node"),
    type: "reference-node",
    position: {
      x: input.referenceKind === "ai-skill" ? 1040 : 320,
      y:
        120 +
        normalizedGraph.nodes.filter(
          (entry) => getReferenceKind(entry) === input.referenceKind
        ).length *
          120
    },
    ref_id: null,
    ui: {
      reference_kind: input.referenceKind
    }
  };

  return autoWireNode(
    {
      ...normalizedGraph,
      nodes: [...normalizedGraph.nodes, node]
    },
    node
  );
}

function getIncomingNodeIds(graph: PackGraphRecord, nodeId: string): string[] {
  return graph.edges
    .filter((edge) => edge.to === nodeId && edge.validation_state !== "ignored")
    .map((edge) => edge.from);
}

export function collectUpstreamNodes(
  graph: PackGraphRecord,
  outputNodeId: string
): PackGraphNodeRecord[] {
  const normalizedGraph = normalizePackGraph(graph);
  const visited = new Set<string>();
  const queue = [outputNodeId];

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (!currentId || visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    for (const nextId of getIncomingNodeIds(normalizedGraph, currentId)) {
      queue.push(nextId);
    }
  }

  return normalizedGraph.nodes.filter((node) => visited.has(node.id));
}

export function summarizeOutput(graph: PackGraphRecord, outputNodeId: string): {
  characters: number;
  regions: number;
  timelines: number;
  events: number;
  factions: number;
  aiSkills: number;
} {
  const normalizedGraph = normalizePackGraph(graph);
  const upstreamNodes = collectUpstreamNodes(normalizedGraph, outputNodeId);
  const connectedAiSkillIds = new Set(
    normalizedGraph.edges
      .filter((edge) => edge.from === outputNodeId && edge.validation_state !== "ignored")
      .map((edge) => edge.to)
  );

  return {
    characters: upstreamNodes.filter(
      (node) => getReferenceKind(node) === "character" && !!node.ref_id
    ).length,
    regions: upstreamNodes.filter(
      (node) => getReferenceKind(node) === "region" && !!node.ref_id
    ).length,
    timelines: upstreamNodes.filter(
      (node) => getReferenceKind(node) === "timeline" && !!node.ref_id
    ).length,
    events: upstreamNodes.filter(
      (node) => getReferenceKind(node) === "event" && !!node.ref_id
    ).length,
    factions: upstreamNodes.filter(
      (node) => getReferenceKind(node) === "faction" && !!node.ref_id
    ).length,
    aiSkills: normalizedGraph.nodes.filter(
      (node) =>
        getReferenceKind(node) === "ai-skill" &&
        connectedAiSkillIds.has(node.id) &&
        !!node.ref_id
    ).length
  };
}

export function getNodeTitle(node: PackGraphNodeRecord): string {
  if (node.type === "dimension-root") {
    return "二十五维度";
  }

  if (node.type === "pack-output") {
    return "卡包输出";
  }

  return (
    readText(node.ui.selected_name) ??
    readText(node.ui.title) ??
    readText(node.ref_id) ??
    "未选择"
  );
}

export function getNodeButtonLabel(node: PackGraphNodeRecord): string {
  if (node.type === "dimension-root" || node.type === "pack-output") {
    return getNodeTitle(node);
  }

  return `${getNodeKindLabel(node)} / ${getNodeTitle(node)}`;
}

export function getConnectedAiSkillNodes(
  graph: PackGraphRecord,
  outputNodeId: string
): PackGraphNodeRecord[] {
  const normalizedGraph = normalizePackGraph(graph);
  const connectedIds = new Set(
    normalizedGraph.edges
      .filter((edge) => edge.from === outputNodeId && edge.validation_state !== "ignored")
      .map((edge) => edge.to)
  );

  return normalizedGraph.nodes.filter(
    (node) => getReferenceKind(node) === "ai-skill" && connectedIds.has(node.id)
  );
}

export function bindReferenceNode(
  graph: PackGraphRecord,
  input: {
    nodeId: string;
    refId: string | null;
    selectedName: string | null;
  }
): PackGraphRecord {
  const normalizedGraph = normalizePackGraph(graph);

  return {
    ...normalizedGraph,
    nodes: normalizedGraph.nodes.map((node) => {
      if (node.id !== input.nodeId) {
        return node;
      }

      return {
        ...node,
        ref_id: input.refId,
        ui: {
          ...node.ui,
          selected_name: input.selectedName
        }
      };
    })
  };
}
