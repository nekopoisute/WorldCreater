import type { AiSkillRecord } from "../lib/api-client";

type AiSkillDraft = Omit<AiSkillRecord, "updated_at">;

export function AiSkillForm({
  draft,
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  isSaving
}: {
  draft: AiSkillDraft;
  onChange(nextDraft: AiSkillDraft): void;
  onSubmit(): void;
  onCancel(): void;
  submitLabel: string;
  isSaving: boolean;
}) {
  return (
    <form
      className="entity-library-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <label className="wb-field">
        <span>技能标题</span>
        <input
          value={draft.title}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
          placeholder="例如：角色扩展"
          required
        />
      </label>
      <label className="wb-field">
        <span>提示词</span>
        <textarea
          rows={6}
          value={draft.prompt}
          onChange={(event) => onChange({ ...draft, prompt: event.target.value })}
          placeholder="描述 AI 生成的内容与格式要求"
        />
      </label>
      <label className="wb-field">
        <span>输出格式</span>
        <select
          value={draft.output_format}
          onChange={(event) =>
            onChange({
              ...draft,
              output_format: event.target.value === "json" ? "json" : "markdown"
            })
          }
        >
          <option value="markdown">Markdown</option>
          <option value="json">JSON</option>
        </select>
      </label>
      <div className="entity-library-form__actions">
        <button className="wb-button" type="submit" disabled={isSaving}>
          {submitLabel}
        </button>
        <button className="wb-button wb-button--ghost" type="button" onClick={onCancel}>
          取消
        </button>
      </div>
    </form>
  );
}
