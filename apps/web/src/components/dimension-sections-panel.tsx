import { useState, useEffect } from "react";
import type { DimensionRecordRecord } from "../lib/api-client";
import type { DimensionSection } from "@world/domain";
import {
  createDimensionSection,
  moveDimensionSection,
  removeDimensionSection,
  updateDimensionSection
} from "../lib/dimension-workbench";

function SectionCard({
  section,
  index,
  total,
  isGenerating,
  onUpdate,
  onSuggest,
  onMove,
  onRemove
}: {
  section: DimensionSection;
  index: number;
  total: number;
  isGenerating: boolean;
  onUpdate(updates: Partial<Pick<DimensionSection, "title" | "body">>): void;
  onSuggest(): void;
  onMove(direction: "up" | "down"): void;
  onRemove(): void;
}) {
  const [title, setTitle] = useState(section.title);
  const [body, setBody] = useState(section.body);

  useEffect(() => { setTitle(section.title); }, [section.title]);
  useEffect(() => { setBody(section.body); }, [section.body]);

  return (
    <article className="workspace-sidecard dimension-section-card">
      <label className="wb-field">
        <span>标题</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => { if (title !== section.title) onUpdate({ title }); }}
        />
      </label>
      <label className="wb-field">
        <span>内容</span>
        <textarea
          rows={6}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onBlur={() => { if (body !== section.body) onUpdate({ body }); }}
        />
      </label>
      <div className="wb-list__actions">
        <button
          className="wb-button wb-button--compact"
          type="button"
          disabled={isGenerating}
          onClick={onSuggest}
        >
          {isGenerating ? "AI 生成中..." : "AI 生成内容"}
        </button>
        {!section.pinned ? (
          <>
            <button
              className="wb-button wb-button--ghost wb-button--compact"
              type="button"
              disabled={index === 0}
              onClick={() => onMove("up")}
            >
              上移
            </button>
            <button
              className="wb-button wb-button--ghost wb-button--compact"
              type="button"
              disabled={index === total - 1}
              onClick={() => onMove("down")}
            >
              下移
            </button>
            <button
              className="wb-button wb-button--ghost wb-button--compact"
              type="button"
              onClick={onRemove}
            >
              删除
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}

export function DimensionSectionsPanel({
  record,
  onChange,
  onSuggestSection
}: {
  record: DimensionRecordRecord;
  onChange(record: DimensionRecordRecord): void;
  onSuggestSection(sectionId: string): Promise<void>;
}) {
  const sections = [...(record.sections ?? [])].sort((left, right) => left.order - right.order);
  const [generating, setGenerating] = useState<Set<string>>(new Set());

  function handleAdd() {
    const section = createDimensionSection();
    onChange({
      ...record,
      sections: [...sections, { ...section, order: sections.length }]
    });
  }

  async function handleSuggest(sectionId: string) {
    if (generating.has(sectionId)) return;
    setGenerating((prev) => new Set(prev).add(sectionId));
    try {
      await onSuggestSection(sectionId);
    } finally {
      setGenerating((prev) => {
        const next = new Set(prev);
        next.delete(sectionId);
        return next;
      });
    }
  }

  return (
    <section className="wb-card dimension-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">自由板块</p>
          <h2>子版面</h2>
        </div>
        <button className="wb-button wb-button--compact" type="button" onClick={handleAdd}>
          添加子版面
        </button>
      </div>

      {sections.length === 0 ? (
        <p className="wb-lead">尚未添加子版面。点击右上角开始创建。</p>
      ) : (
        <div className="dimension-sections-list">
          {sections.map((section, index) => (
            <SectionCard
              key={section.id}
              section={section}
              index={index}
              total={sections.length}
              isGenerating={generating.has(section.id)}
              onUpdate={(updates) => onChange(updateDimensionSection(record, section.id, updates))}
              onSuggest={() => void handleSuggest(section.id)}
              onMove={(dir) => onChange(moveDimensionSection(record, section.id, dir))}
              onRemove={() => onChange(removeDimensionSection(record, section.id))}
            />
          ))}
        </div>
      )}
    </section>
  );
}
