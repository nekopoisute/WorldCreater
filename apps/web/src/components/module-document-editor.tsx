import { useState } from "react";
import type { WorldModuleRecord } from "../lib/api-client";
import { getModuleStatusLabel, getModuleTypeLabel, uiCopy } from "../lib/ui-copy";

export function ModuleDocumentEditor({
  module,
  onChange,
  onSave
}: {
  module: WorldModuleRecord;
  onChange(module: WorldModuleRecord): void;
  onSave(module: WorldModuleRecord): Promise<void>;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<string>("");

  async function handleSave() {
    setIsSaving(true);
    setStatus("");

    try {
      await onSave(module);
      setStatus(uiCopy.module.saved);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : uiCopy.module.saveFailed);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="document-card">
      <div className="document-card__header">
        <div>
          <p className="eyebrow">{uiCopy.module.documentFlow}</p>
          <h1>{module.title}</h1>
          <p className="document-card__meta">
            {uiCopy.module.type}\uff1a{getModuleTypeLabel(module.type)} \u00b7{" "}
            {uiCopy.module.status}\uff1a{getModuleStatusLabel(module.status)}
          </p>
        </div>
        <button type="button" onClick={() => void handleSave()} disabled={isSaving}>
          {isSaving ? uiCopy.actions.saving : uiCopy.actions.savePage}
        </button>
      </div>

      <div className="chip-list">
        {module.tags.length > 0 ? (
          module.tags.map((tag) => (
            <span key={tag} className="chip">
              #{tag}
            </span>
          ))
        ) : (
          <span className="chip chip--muted">{uiCopy.module.noTags}</span>
        )}
      </div>

      <div className="document-form">
        <label className="field-group">
          <span>{uiCopy.fields.title}</span>
          <input
            aria-label={uiCopy.fields.title}
            value={module.title}
            onChange={(event) =>
              onChange({
                ...module,
                title: event.target.value
              })
            }
          />
        </label>

        <label className="field-group">
          <span>{uiCopy.fields.summary}</span>
          <textarea
            aria-label={uiCopy.fields.summary}
            rows={4}
            value={module.summary}
            onChange={(event) =>
              onChange({
                ...module,
                summary: event.target.value
              })
            }
          />
        </label>

        <label className="field-group">
          <span>{uiCopy.fields.content}</span>
          <textarea
            aria-label={uiCopy.fields.content}
            rows={18}
            value={module.content}
            onChange={(event) =>
              onChange({
                ...module,
                content: event.target.value
              })
            }
          />
        </label>
      </div>

      {status ? <p className="inline-status">{status}</p> : null}
    </section>
  );
}
