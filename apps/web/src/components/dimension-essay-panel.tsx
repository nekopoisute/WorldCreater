import type { DimensionRecordRecord } from "../lib/api-client";
import { essaySectionMap, updateEssayField } from "../lib/dimension-workbench";

export function DimensionEssayPanel({
  record,
  onChange
}: {
  record: DimensionRecordRecord;
  onChange(record: DimensionRecordRecord): void;
}) {
  const definitionSection = essaySectionMap.definition;

  return (
    <section className="wb-card dimension-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">论述层</p>
          <h2>长文解释</h2>
        </div>
      </div>

      <label className="wb-field">
        <span>{definitionSection.label}</span>
        <textarea
          aria-label={definitionSection.label}
          rows={5}
          value={record.essay.definition}
          onChange={(event) =>
            onChange(updateEssayField(record, "definition", event.target.value))
          }
        />
      </label>
    </section>
  );
}
