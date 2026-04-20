import { useState, useEffect } from "react";
import type { DimensionTemplateDefinition } from "@world/domain";
import type { DimensionRecordRecord, EntityIndexEntryRecord } from "../lib/api-client";
import {
  adoptEssaySuggestion,
  adoptEvidenceSuggestion,
  adoptSectionSuggestion,
  adoptStructureSuggestion
} from "../lib/dimension-workbench";
import { DimensionAiPanel } from "./dimension-ai-panel";
import { DimensionEvidencePanel } from "./dimension-evidence-panel";
import { DimensionSectionsPanel } from "./dimension-sections-panel";

export function DimensionWorkspace({
  template,
  record,
  entityOptions,
  onChange,
  onSave,
  onSuggestSection
}: {
  template: DimensionTemplateDefinition;
  record: DimensionRecordRecord;
  entityOptions: EntityIndexEntryRecord[];
  onChange(record: DimensionRecordRecord): void;
  onSave(): Promise<void>;
  onSuggestSection(sectionId: string): Promise<void>;
}) {
  const [summary, setSummary] = useState(record.summary);
  useEffect(() => { setSummary(record.summary); }, [record.summary]);

  return (
    <section className="dimension-workbench">
      <header className="wb-card dimension-workbench__hero">
        <div>
          <p className="wb-kicker">{template.groupLabel}</p>
          <h1>{record.title}</h1>
          <p className="wb-lead">
            {record.summary || "先用一句话定义这一维度当前的世界结论。"}
          </p>
        </div>
        <div className="dimension-workbench__stats">
          <span>{record.review.progress}% 完成</span>
          <button className="wb-button" type="button" onClick={() => void onSave()}>
            保存维度
          </button>
        </div>
      </header>

      <section className="wb-card">
        <label className="wb-field">
          <span>总览摘要</span>
          <textarea
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            onBlur={() => { if (summary !== record.summary) onChange({ ...record, summary }); }}
            placeholder="用一句话定义这一维度当前的世界结论"
          />
        </label>
      </section>

      <DimensionSectionsPanel
        record={record}
        onChange={onChange}
        onSuggestSection={onSuggestSection}
      />

      <DimensionEvidencePanel
        record={record}
        entityOptions={entityOptions}
        onChange={onChange}
      />

      <DimensionAiPanel
        record={record}
        onAdoptStructureSuggestion={(suggestion) =>
          onChange(adoptStructureSuggestion(record, suggestion))
        }
        onAdoptEssaySuggestion={(suggestion) =>
          onChange(adoptEssaySuggestion(record, suggestion))
        }
        onAdoptEvidenceSuggestion={(suggestion) =>
          onChange(adoptEvidenceSuggestion(record, suggestion))
        }
        onAdoptSectionSuggestion={(suggestion) =>
          onChange(adoptSectionSuggestion(record, suggestion))
        }
      />
    </section>
  );
}
