import { useState } from "react";
import type { DimensionTemplateDefinition } from "@world/domain";
import type { DimensionRecordRecord } from "../lib/api-client";
import {
  structureFieldMap,
  toggleDimensionReference,
  updateStructureField
} from "../lib/dimension-workbench";

function listValueToText(value: string[]): string {
  return value.join("\n");
}

function textToListValue(value: string): string[] {
  return value
    .split("\n")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function summarizeDimensionSelection(
  selectedIds: string[],
  dimensionOptions: DimensionTemplateDefinition[]
): string {
  if (selectedIds.length === 0) {
    return "未选择";
  }

  const titles = selectedIds
    .map((selectedId) => dimensionOptions.find((option) => option.id === selectedId)?.title)
    .filter((title): title is string => Boolean(title));

  if (titles.length <= 2) {
    return titles.join("、");
  }

  return `${titles.slice(0, 2).join("、")} 等 ${titles.length} 项`;
}

export function DimensionStructurePanel({
  record,
  dimensionOptions,
  onChange
}: {
  record: DimensionRecordRecord;
  dimensionOptions: DimensionTemplateDefinition[];
  onChange(record: DimensionRecordRecord): void;
}) {
  const [expandedField, setExpandedField] = useState<"affects" | "depends_on" | null>(null);
  const thesisField = structureFieldMap.thesis;
  const affectsField = structureFieldMap.affects;
  const dependsOnField = structureFieldMap.depends_on;
  const openPointsField = structureFieldMap.open_points;

  function renderReferenceEditor(
    fieldId: "affects" | "depends_on",
    label: string,
    selectedIds: string[],
    buttonLabel: string,
    optionsLabel: string
  ) {
    const isExpanded = expandedField === fieldId;

    return (
      <section className="workspace-sidecard dimension-reference-card">
        <div className="dimension-reference-card__header">
          <div className="dimension-reference-card__summary">
            <p className="wb-kicker">{label}</p>
            <p>{summarizeDimensionSelection(selectedIds, dimensionOptions)}</p>
          </div>
          <button
            type="button"
            className="wb-button wb-button--ghost wb-button--compact"
            aria-expanded={isExpanded}
            onClick={() => setExpandedField(isExpanded ? null : fieldId)}
          >
            {buttonLabel}
          </button>
        </div>

        {isExpanded ? (
          <div
            className="dimension-reference-card__options"
            role="group"
            aria-label={optionsLabel}
          >
            {dimensionOptions.map((option) => (
              <label key={`${fieldId}-${option.id}`} className="dimension-reference-card__option">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(option.id)}
                  onChange={() => onChange(toggleDimensionReference(record, fieldId, option.id))}
                />
                <span>{option.title}</span>
              </label>
            ))}
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section className="wb-card dimension-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">结构层</p>
          <h2>结构与边界</h2>
        </div>
      </div>

      <div className="workspace-form">
        <label className="wb-field">
          <span>{thesisField.label}</span>
          <textarea
            aria-label={thesisField.label}
            rows={4}
            value={record.structure.thesis}
            onChange={(event) =>
              onChange(updateStructureField(record, "thesis", event.target.value))
            }
          />
        </label>
      </div>

      {renderReferenceEditor(
        "affects",
        affectsField.label,
        record.structure.affects,
        "编辑影响维度",
        "影响维度选项"
      )}

      {renderReferenceEditor(
        "depends_on",
        dependsOnField.label,
        record.structure.depends_on,
        "编辑依赖维度",
        "依赖维度选项"
      )}

      <section className="workspace-sidecard">
        <p className="wb-kicker">{openPointsField.label}</p>
        <ul className="wb-list">
          {record.structure.open_points.length === 0 ? (
            <li>当前没有待解问题。</li>
          ) : (
            record.structure.open_points.map((question) => <li key={question}>{question}</li>)
          )}
        </ul>
        <label className="wb-field">
          <span>{openPointsField.label}编辑</span>
          <textarea
            rows={5}
            value={listValueToText(record.structure.open_points)}
            onChange={(event) =>
              onChange(
                updateStructureField(
                  record,
                  "open_points",
                  textToListValue(event.target.value)
                )
              )
            }
          />
        </label>
      </section>
    </section>
  );
}
