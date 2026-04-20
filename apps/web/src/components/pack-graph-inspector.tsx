import { useState } from "react";
import { useAsyncAction } from "../lib/use-async-action";
import type {
  AiSkillRecord,
  CharacterProfileRecord,
  GenerationTaskRecord,
  PackGraphRecord,
  PackGraphReferenceKind,
  TimelineEntryRecord,
  WorldCardRecord
} from "../lib/api-client";
import {
  getConnectedAiSkillNodes,
  getNodeKindLabel,
  getNodeTitle,
  getReferenceKind
} from "../lib/pack-graph-model";

type DraftSection = {
  key?: string;
  title?: string;
  content?: string;
};

type ReferenceOption = {
  id: string;
  label: string;
};

function getSections(draft: GenerationTaskRecord | null): DraftSection[] {
  const raw = draft?.suggestion_draft.sections;

  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter((entry): entry is DraftSection => {
    return typeof entry === "object" && entry !== null;
  });
}

function getReferenceOptions(input: {
  referenceKind: PackGraphReferenceKind | null;
  characters: CharacterProfileRecord[];
  cards: WorldCardRecord[];
  timelines: TimelineEntryRecord[];
  aiSkills: AiSkillRecord[];
}): ReferenceOption[] {
  switch (input.referenceKind) {
    case "character":
      return input.characters.map((entry) => ({ id: entry.id, label: entry.name }));
    case "region":
      return input.cards
        .filter((entry) => entry.type === "region")
        .map((entry) => ({ id: entry.id, label: entry.title }));
    case "timeline":
      return input.timelines.map((entry) => ({ id: entry.id, label: entry.title }));
    case "event":
      return input.cards
        .filter((entry) => entry.type === "event")
        .map((entry) => ({ id: entry.id, label: entry.title }));
    case "faction":
      return input.cards
        .filter((entry) => entry.type === "faction")
        .map((entry) => ({ id: entry.id, label: entry.title }));
    case "ai-skill":
      return input.aiSkills.map((entry) => ({ id: entry.id, label: entry.title }));
    default:
      return [];
  }
}

export function PackGraphInspector({
  graph,
  selectedNodeId,
  characters,
  cards,
  timelines,
  aiSkills,
  latestDraft,
  onBindReference,
  onRun,
  onSave
}: {
  graph: PackGraphRecord;
  selectedNodeId: string | null;
  characters: CharacterProfileRecord[];
  cards: WorldCardRecord[];
  timelines: TimelineEntryRecord[];
  aiSkills: AiSkillRecord[];
  latestDraft: GenerationTaskRecord | null;
  onBindReference(nodeId: string, refId: string | null): void;
  onRun(outputNodeId: string, aiSkillId: string): Promise<void>;
  onSave(): Promise<void>;
}) {
  const selectedNode = graph.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const [runningNodes, setRunningNodes] = useState<Set<string>>(new Set());

  async function handleRun(outputNodeId: string, aiSkillId: string, nodeId: string) {
    if (runningNodes.has(nodeId)) return;
    setRunningNodes((prev) => new Set(prev).add(nodeId));
    try {
      await onRun(outputNodeId, aiSkillId);
    } finally {
      setRunningNodes((prev) => { const next = new Set(prev); next.delete(nodeId); return next; });
    }
  }

  const selectedReferenceKind = selectedNode ? getReferenceKind(selectedNode) : null;
  const referenceOptions = getReferenceOptions({
    referenceKind: selectedReferenceKind,
    characters,
    cards,
    timelines,
    aiSkills
  });
  const aiSkillNodes = getConnectedAiSkillNodes(graph, graph.output_node_id);
  const sections = getSections(latestDraft);

  return (
    <aside className="wb-card pack-graph-inspector">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">监视面板</p>
          <h2>节点详情</h2>
        </div>
        <button className="wb-button wb-button--ghost" onClick={() => void onSave()} type="button">
          保存图板
        </button>
      </div>
      <div className="pack-graph-tabs">
        <button className="wb-button wb-button--ghost" type="button">
          概览
        </button>
        <button className="wb-button wb-button--ghost" type="button">
          连接
        </button>
        <button className="wb-button wb-button--ghost" type="button">
          执行
        </button>
      </div>
      {selectedNode ? (
        <div className="pack-graph-inspector__section">
          <strong>{`${getNodeKindLabel(selectedNode)} / ${getNodeTitle(selectedNode)}`}</strong>
          {selectedReferenceKind ? (
            <label className="wb-field">
              <span>引用对象</span>
              <select
                aria-label="引用对象"
                value={selectedNode.ref_id ?? ""}
                onChange={(event) =>
                  onBindReference(selectedNode.id, event.target.value || null)
                }
              >
                <option value="">未选择</option>
                {referenceOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
      <div className="pack-graph-inspector__section">
        <strong>已连接的 AI 技能</strong>
        <ul className="wb-list">
          {aiSkillNodes.length === 0 ? <li>当前输出节点尚未连接 AI 技能。</li> : null}
          {aiSkillNodes.map((node) => (
            <li key={node.id}>
              <strong>{getNodeTitle(node)}</strong>
              <button
                className="wb-button"
                disabled={!node.ref_id || runningNodes.has(node.id)}
                onClick={() => void handleRun(graph.output_node_id, node.ref_id ?? "", node.id)}
                type="button"
              >
                {runningNodes.has(node.id) ? "生成中..." : `运行 ${getNodeTitle(node)}`}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="pack-graph-inspector__section">
        <strong>最新结果</strong>
        {sections.length === 0 ? <p className="wb-empty">暂无生成结果。</p> : null}
        {sections.map((section, index) => (
          <p key={`${section.key ?? section.title ?? "section"}-${index}`}>
            {String(section.content ?? "")}
          </p>
        ))}
      </div>
    </aside>
  );
}
