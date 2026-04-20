import type { DimensionRecordRecord } from "../lib/api-client";
import { essaySectionMap, structureFieldMap } from "../lib/dimension-workbench";

export function DimensionAiPanel({
  record,
  onAdoptStructureSuggestion,
  onAdoptEssaySuggestion,
  onAdoptEvidenceSuggestion,
  onAdoptSectionSuggestion
}: {
  record: DimensionRecordRecord;
  onAdoptStructureSuggestion(
    suggestion: DimensionRecordRecord["llm_workspace"]["structure_suggestions"][number]
  ): void;
  onAdoptEssaySuggestion(
    suggestion: DimensionRecordRecord["llm_workspace"]["essay_suggestions"][number]
  ): void;
  onAdoptEvidenceSuggestion(
    suggestion: DimensionRecordRecord["llm_workspace"]["evidence_suggestions"][number]
  ): void;
  onAdoptSectionSuggestion(
    suggestion: NonNullable<DimensionRecordRecord["llm_workspace"]["section_suggestions"]>[number]
  ): void;
}) {
  const hasSuggestions =
    record.llm_workspace.structure_suggestions.length > 0 ||
    record.llm_workspace.essay_suggestions.length > 0 ||
    record.llm_workspace.evidence_suggestions.length > 0 ||
    (record.llm_workspace.section_suggestions?.length ?? 0) > 0;

  return (
    <section className="wb-card dimension-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">AI 建议区</p>
          <h2>AI 只在这里起草，不直接改写正文</h2>
        </div>
      </div>

      {!hasSuggestions ? (
        <p className="wb-lead">当前还没有暂存建议。</p>
      ) : (
        <div className="dimension-ai-list">
          {record.llm_workspace.structure_suggestions.map((suggestion) => {
            const label = structureFieldMap[suggestion.field_id].label;
            const content = Array.isArray(suggestion.value)
              ? suggestion.value.join(" / ")
              : suggestion.value;

            return (
              <article
                key={`${suggestion.field_id}-${suggestion.reason}-${content}`}
                className="workspace-sidecard dimension-ai-card"
              >
                <p className="wb-kicker">{label}</p>
                <p>{content}</p>
                <small>{suggestion.reason}</small>
                <button
                  className="wb-button wb-button--ghost wb-button--compact"
                  type="button"
                  onClick={() => onAdoptStructureSuggestion(suggestion)}
                >
                  采纳{label}
                </button>
              </article>
            );
          })}

          {record.llm_workspace.essay_suggestions.map((suggestion) => {
            const label = essaySectionMap[suggestion.section_id].label;

            return (
              <article
                key={`${suggestion.section_id}-${suggestion.reason}-${suggestion.content}`}
                className="workspace-sidecard dimension-ai-card"
              >
                <p className="wb-kicker">{label}</p>
                <p>{suggestion.content}</p>
                <small>{suggestion.reason}</small>
                <button
                  className="wb-button wb-button--ghost wb-button--compact"
                  type="button"
                  onClick={() => onAdoptEssaySuggestion(suggestion)}
                >
                  采纳{label}
                </button>
              </article>
            );
          })}

          {record.llm_workspace.evidence_suggestions.map((suggestion) => (
            <article
              key={`${suggestion.entity_id}-${suggestion.group_id}-${suggestion.reason}`}
              className="workspace-sidecard dimension-ai-card"
            >
              <p className="wb-kicker">{suggestion.group_id}</p>
              <p>{suggestion.entity_id}</p>
              <small>{suggestion.reason}</small>
              <button
                className="wb-button wb-button--ghost wb-button--compact"
                type="button"
                onClick={() => onAdoptEvidenceSuggestion(suggestion)}
              >
                添加引用行
              </button>
            </article>
          ))}

          {(record.llm_workspace.section_suggestions ?? []).map((suggestion) => {
            const section = (record.sections ?? []).find(
              (entry) => entry.id === suggestion.section_id
            );

            return (
              <article
                key={`${suggestion.section_id}-${suggestion.reason}-${suggestion.content}`}
                className="workspace-sidecard dimension-ai-card"
              >
                <p className="wb-kicker">子版面建议</p>
                <strong>{section?.title ?? suggestion.section_id}</strong>
                <p>{suggestion.content}</p>
                <small>{suggestion.reason}</small>
                <button
                  className="wb-button wb-button--ghost wb-button--compact"
                  type="button"
                  onClick={() => onAdoptSectionSuggestion(suggestion)}
                >
                  采纳内容
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
