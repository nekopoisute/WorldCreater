import { useDeferredValue, useState } from "react";
import type { PackGraphReferenceKind } from "../lib/api-client";

type PaletteAction = {
  referenceKind: PackGraphReferenceKind;
  label: string;
};

const paletteActions: PaletteAction[] = [
  { referenceKind: "character", label: "新建人物节点" },
  { referenceKind: "region", label: "新建地区节点" },
  { referenceKind: "timeline", label: "新建时间线节点" },
  { referenceKind: "event", label: "新建事件节点" },
  { referenceKind: "faction", label: "新建势力节点" },
  { referenceKind: "ai-skill", label: "新建 AI 技能节点" }
];

export function PackGraphPalette({
  onInsert,
  onClose
}: {
  onInsert(input: { referenceKind: PackGraphReferenceKind }): void;
  onClose(): void;
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const entries = paletteActions.filter((entry) =>
    entry.label.toLowerCase().includes(deferredQuery.trim().toLowerCase())
  );

  return (
    <div className="pack-graph-palette">
      <div className="pack-graph-palette__dialog">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">节点索引</p>
            <h2>按空格索引节点</h2>
          </div>
          <button className="wb-button wb-button--ghost" onClick={onClose} type="button">
            关闭
          </button>
        </div>
        <label className="wb-field">
          <span>搜索</span>
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <ul className="wb-list">
          {entries.length === 0 ? <li>没有匹配的节点类型。</li> : null}
          {entries.map((entry) => (
            <li key={entry.referenceKind}>
              <button
                className="wb-button"
                onClick={() => onInsert({ referenceKind: entry.referenceKind })}
                type="button"
              >
                {entry.label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
