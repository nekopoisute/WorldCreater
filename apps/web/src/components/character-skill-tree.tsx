import { useState } from "react";
import type { CharacterProfileRecord, CharacterSkillRecord } from "../lib/api-client";

const NODE_W = 96;
const H_GAP = 20;
const ICON_BOTTOM = 64;  // bezier endpoint: bottom of icon within node
const NODE_H = 128;      // full node height for vertical layout spacing
const V_GAP = 48;

type LayoutNode = {
  skill: CharacterSkillRecord;
  learnedEntry: CharacterProfileRecord["skills"][number] | undefined;
  children: LayoutNode[];
  x: number;
  y: number;
};

function buildCategoryTree(
  skills: CharacterSkillRecord[],
  learnedMap: Map<string, CharacterProfileRecord["skills"][number]>
): LayoutNode[] {
  const nameToSkill = new Map(skills.map((s) => [s.name, s]));
  const nodeMap = new Map<string, LayoutNode>();
  for (const s of skills) {
    nodeMap.set(s.id, {
      skill: s,
      learnedEntry: learnedMap.get(s.id),
      children: [],
      x: 0,
      y: 0
    });
  }

  const childSet = new Set<string>();
  for (const node of nodeMap.values()) {
    if (!node.skill.prerequisites) continue;
    for (const [name, parent] of nameToSkill) {
      if (parent.id !== node.skill.id && node.skill.prerequisites.includes(name)) {
        nodeMap.get(parent.id)!.children.push(node);
        childSet.add(node.skill.id);
        break;
      }
    }
  }

  return [...nodeMap.values()].filter((n) => !childSet.has(n.skill.id));
}

function subtreeWidth(node: LayoutNode): number {
  if (node.children.length === 0) return NODE_W + H_GAP;
  return node.children.reduce((sum, c) => sum + subtreeWidth(c), 0);
}

function layoutNode(node: LayoutNode, offsetX: number, depth: number): void {
  const sw = subtreeWidth(node);
  node.x = offsetX + sw / 2 - NODE_W / 2;
  node.y = depth * (NODE_H + V_GAP);
  let childX = offsetX;
  for (const child of node.children) {
    layoutNode(child, childX, depth + 1);
    childX += subtreeWidth(child);
  }
}

function collectAll(roots: LayoutNode[]): LayoutNode[] {
  const result: LayoutNode[] = [];
  function walk(n: LayoutNode) {
    result.push(n);
    for (const c of n.children) walk(c);
  }
  for (const r of roots) walk(r);
  return result;
}

function collectEdges(roots: LayoutNode[]): Array<{ from: LayoutNode; to: LayoutNode }> {
  const edges: Array<{ from: LayoutNode; to: LayoutNode }> = [];
  function walk(n: LayoutNode) {
    for (const c of n.children) {
      edges.push({ from: n, to: c });
      walk(c);
    }
  }
  for (const r of roots) walk(r);
  return edges;
}

const CATEGORY_EMOJI: Record<string, string> = {
  战斗: "⚔",
  魔法: "✨",
  社交: "💬",
  知识: "📚",
  潜行: "🌑",
  医疗: "💊",
  工艺: "🔨",
  探索: "🧭",
  其他: "⭐"
};

function SkillDetailModal({
  skill,
  onClose
}: {
  skill: CharacterSkillRecord;
  onClose(): void;
}) {
  return (
    <div className="skill-detail-overlay" onClick={onClose}>
      <div className="skill-detail-modal" onClick={(e) => e.stopPropagation()}>
        <button className="skill-detail-modal__close" type="button" onClick={onClose}>
          {"×"}
        </button>
        <strong className="skill-detail-modal__name">{skill.name}</strong>
        <span className="wb-tag">{skill.category}</span>
        {skill.description ? <p>{skill.description}</p> : null}
        {skill.prerequisites ? (
          <p className="skill-detail-modal__meta">{"前置：" + skill.prerequisites}</p>
        ) : null}
        {skill.source ? (
          <p className="skill-detail-modal__meta">{"来源：" + skill.source}</p>
        ) : null}
        {skill.restrictions ? (
          <p className="skill-detail-modal__meta">{"限制：" + skill.restrictions}</p>
        ) : null}
      </div>
    </div>
  );
}

function SkillTreeNode({
  node,
  onAdd,
  onRemove,
  onChangeLevel,
  onShowDetail
}: {
  node: LayoutNode;
  onAdd(skillId: string): void;
  onRemove(skillId: string): void;
  onChangeLevel(skillId: string, value: number): void;
  onShowDetail(skill: CharacterSkillRecord): void;
}) {
  const { skill, learnedEntry } = node;
  const learned = learnedEntry !== undefined;
  const icon = CATEGORY_EMOJI[skill.category] ?? "⭐";

  return (
    <div
      className={`skill-tree-node${learned ? " skill-tree-node--learned" : " skill-tree-node--locked"}`}
      style={{ left: node.x, top: node.y }}
    >
      {learned ? (
        <button
          className="skill-tree-node__remove"
          type="button"
          title={"移除 " + skill.name}
          onClick={() => onRemove(skill.id)}
        >
          {"×"}
        </button>
      ) : null}

      <button
        className="skill-tree-node__icon"
        type="button"
        title={skill.name}
        onClick={() => onShowDetail(skill)}
      >
        <span>{icon}</span>
        {learned && learnedEntry!.value > 0 ? (
          <span className="skill-tree-node__level-badge">{learnedEntry!.value}</span>
        ) : null}
      </button>

      <span className="skill-tree-node__name">{skill.name}</span>

      {learned ? (
        <input
          className="skill-tree-node__level-input"
          type="number"
          min={0}
          max={5}
          value={learnedEntry!.value}
          aria-label={skill.name + " 等级"}
          onChange={(e) => {
            const v = Math.min(5, Math.max(0, Math.floor(e.target.valueAsNumber) || 0));
            onChangeLevel(skill.id, v);
          }}
        />
      ) : (
        <button
          className="skill-tree-node__add"
          type="button"
          aria-label={"学习" + skill.name}
          onClick={() => onAdd(skill.id)}
        >
          {"学习"}
        </button>
      )}
    </div>
  );
}

function SkillTreeCategory({
  category,
  skills,
  learnedMap,
  onAdd,
  onRemove,
  onChangeLevel,
  onShowDetail
}: {
  category: string;
  skills: CharacterSkillRecord[];
  learnedMap: Map<string, CharacterProfileRecord["skills"][number]>;
  onAdd(skillId: string): void;
  onRemove(skillId: string): void;
  onChangeLevel(skillId: string, value: number): void;
  onShowDetail(skill: CharacterSkillRecord): void;
}) {
  const roots = buildCategoryTree(skills, learnedMap);

  let offsetX = 0;
  for (const root of roots) {
    layoutNode(root, offsetX, 0);
    offsetX += subtreeWidth(root);
  }

  const allNodes = collectAll(roots);
  const edges = collectEdges(roots);

  const canvasW = Math.max(offsetX, NODE_W);
  const maxY = allNodes.reduce((m, n) => Math.max(m, n.y), 0);
  const canvasH = maxY + NODE_H + 12;

  const learnedCount = allNodes.filter((n) => n.learnedEntry !== undefined).length;

  return (
    <div className="skill-tree-group">
      <div className="skill-tree-group__header">
        <h3>{category}</h3>
        {learnedCount > 0 ? (
          <span className="skill-tree-group__badge">
            {learnedCount + "/" + skills.length}
          </span>
        ) : null}
      </div>
      <div className="skill-tree-canvas-wrap" style={{ height: canvasH }}>
        <svg className="skill-tree-svg" width={canvasW} height={canvasH}>
          {edges.map((edge, i) => {
            const x1 = edge.from.x + NODE_W / 2;
            const y1 = edge.from.y + ICON_BOTTOM;
            const x2 = edge.to.x + NODE_W / 2;
            const y2 = edge.to.y;
            const cy = (y1 + y2) / 2;
            return (
              <path
                key={i}
                d={`M ${x1} ${y1} C ${x1} ${cy}, ${x2} ${cy}, ${x2} ${y2}`}
                fill="none"
                stroke="rgba(160, 100, 45, 0.35)"
                strokeWidth={2}
                strokeDasharray={edge.to.learnedEntry !== undefined ? undefined : "5,4"}
              />
            );
          })}
        </svg>
        {allNodes.map((node) => (
          <SkillTreeNode
            key={node.skill.id}
            node={node}
            onAdd={onAdd}
            onRemove={onRemove}
            onChangeLevel={onChangeLevel}
            onShowDetail={onShowDetail}
          />
        ))}
      </div>
    </div>
  );
}

export function CharacterSkillTree({
  character,
  allSkills,
  worldId,
  onChange
}: {
  character: CharacterProfileRecord;
  allSkills: CharacterSkillRecord[];
  worldId: string;
  onChange(character: CharacterProfileRecord): void;
}) {
  const [detailSkill, setDetailSkill] = useState<CharacterSkillRecord | null>(null);

  const learnedMap = new Map(character.skills.map((e) => [e.skill_id, e]));

  function handleAdd(skillId: string) {
    if (learnedMap.has(skillId)) return;
    onChange({
      ...character,
      skills: [...character.skills, { skill_id: skillId, value: 1, description: "" }]
    });
  }

  function handleRemove(skillId: string) {
    onChange({
      ...character,
      skills: character.skills.filter((e) => e.skill_id !== skillId)
    });
  }

  function handleChangeLevel(skillId: string, value: number) {
    onChange({
      ...character,
      skills: character.skills.map((e) =>
        e.skill_id === skillId ? { ...e, value } : e
      )
    });
  }

  const grouped = new Map<string, CharacterSkillRecord[]>();
  for (const skill of allSkills) {
    const cat = skill.category || "其他";
    const group = grouped.get(cat) ?? [];
    group.push(skill);
    grouped.set(cat, group);
  }

  const learnedSkillIds = new Set(character.skills.map((e) => e.skill_id));
  const sortedCategories = [...grouped.entries()].sort(([catA, sA], [catB, sB]) => {
    const aHas = sA.some((s) => learnedSkillIds.has(s.id));
    const bHas = sB.some((s) => learnedSkillIds.has(s.id));
    if (aHas && !bHas) return -1;
    if (!aHas && bHas) return 1;
    return catA.localeCompare(catB, "zh");
  });

  if (allSkills.length === 0) {
    return (
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">{"学习路径"}</p>
            <h2>{"技能树"}</h2>
          </div>
        </div>
        <p className="wb-lead">{"尚未创建技能库。先前往人物技能库添加技能。"}</p>
      </section>
    );
  }

  return (
    <section className="wb-card">
      {detailSkill ? (
        <SkillDetailModal skill={detailSkill} onClose={() => setDetailSkill(null)} />
      ) : null}

      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">{"学习路径"}</p>
          <h2>{"技能树"}</h2>
        </div>
        <span className="skill-tree-progress">
          {character.skills.length + " / " + allSkills.length + " 已学"}
        </span>
      </div>
      <p className="wb-hint">
        {"点击图标查看技能详情，「学习」添加技能，× 移除，图标下方可编辑等级（0–5）。"}
      </p>

      <div className="skill-tree-groups">
        {sortedCategories.map(([category, skills]) => (
          <SkillTreeCategory
            key={category}
            category={category}
            skills={skills}
            learnedMap={learnedMap}
            onAdd={handleAdd}
            onRemove={handleRemove}
            onChangeLevel={handleChangeLevel}
            onShowDetail={setDetailSkill}
          />
        ))}
      </div>
    </section>
  );
}
