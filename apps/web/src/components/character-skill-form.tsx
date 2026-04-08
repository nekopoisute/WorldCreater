import type { CharacterSkillRecord } from "../lib/api-client";

export function CharacterSkillForm({
  draft,
  onChange,
  onSubmit,
  onCancel,
  submitLabel,
  isSaving
}: {
  draft: CharacterSkillRecord;
  onChange(nextDraft: CharacterSkillRecord): void;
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
        <span>技能名称</span>
        <input
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          placeholder="输入技能名称"
          required
        />
      </label>
      <label className="wb-field">
        <span>技能分类</span>
        <input
          value={draft.category}
          onChange={(event) => onChange({ ...draft, category: event.target.value })}
          placeholder="例如：通用、战斗、潜行"
          required
        />
      </label>
      <label className="wb-field">
        <span>技能描述</span>
        <textarea
          rows={4}
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
          placeholder="简要说明技能效果与表现"
        />
      </label>
      <label className="wb-field">
        <span>学习前提</span>
        <textarea
          rows={3}
          value={draft.prerequisites}
          onChange={(event) => onChange({ ...draft, prerequisites: event.target.value })}
          placeholder="例如：需要特定属性或技能"
        />
      </label>
      <label className="wb-field">
        <span>技能来源</span>
        <input
          value={draft.source}
          onChange={(event) => onChange({ ...draft, source: event.target.value })}
          placeholder="例如：学院课程、古老卷轴"
        />
      </label>
      <label className="wb-field">
        <span>限制条件</span>
        <textarea
          rows={3}
          value={draft.restrictions}
          onChange={(event) => onChange({ ...draft, restrictions: event.target.value })}
          placeholder="例如：只能在特定环境使用"
        />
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
