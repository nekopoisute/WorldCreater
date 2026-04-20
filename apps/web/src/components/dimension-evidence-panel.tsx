import { dimensionEvidenceGroupCatalog } from "@world/domain";
import type {
  DimensionRecordRecord,
  EntityIndexEntryRecord
} from "../lib/api-client";
import {
  createEvidenceRow,
  removeEvidenceRow,
  updateEvidenceEntity
} from "../lib/dimension-workbench";
import { EntitySelect } from "./entity-select";

export function DimensionEvidencePanel({
  record,
  entityOptions,
  onChange
}: {
  record: DimensionRecordRecord;
  entityOptions: EntityIndexEntryRecord[];
  onChange(record: DimensionRecordRecord): void;
}) {
  const directEvidence = record.evidence.filter((entry) => entry.group_id === "direct");

  return (
    <section className="wb-card dimension-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">引用层</p>
          <h2>引用与锚点</h2>
        </div>
        <div className="wb-list__actions">
          <button
            className="wb-button wb-button--ghost"
            type="button"
            onClick={() =>
              onChange({
                ...record,
                evidence: [...record.evidence, createEvidenceRow("direct")]
              })
            }
          >
            添加直接引用
          </button>
        </div>
      </div>

      <div className="dimension-evidence-grid">
        {directEvidence.length === 0 ? (
          <p className="wb-lead">还没有直接引用。</p>
        ) : (
          directEvidence.map((entry) => {
            const allowedKinds =
              dimensionEvidenceGroupCatalog.find((group) => group.id === entry.group_id)
                ?.allowedEntityKinds ?? [];
            const allowedKindSet = new Set<string>(allowedKinds);
            const selectableEntities = entityOptions.filter((entity) =>
              allowedKindSet.has(entity.kind)
            );

            return (
              <article key={entry.id} className="workspace-sidecard">
                <EntitySelect
                  entities={selectableEntities}
                  value={entry.entity_id}
                  label="引用实体"
                  onChange={(nextId) => {
                    const nextEntity =
                      selectableEntities.find((entity) => entity.id === nextId) ?? null;
                    onChange(updateEvidenceEntity(record, entry.id, nextEntity));
                  }}
                />
                <label className="wb-field">
                  <span>引用说明</span>
                  <textarea
                    aria-label="引用说明"
                    rows={3}
                    value={entry.note}
                    onChange={(event) =>
                      onChange({
                        ...record,
                        evidence: record.evidence.map((candidate) =>
                          candidate.id === entry.id
                            ? { ...candidate, note: event.target.value }
                            : candidate
                        )
                      })
                    }
                  />
                </label>
                <button
                  className="wb-button wb-button--ghost wb-button--compact"
                  type="button"
                  onClick={() => onChange(removeEvidenceRow(record, entry.id))}
                >
                  删除引用
                </button>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
