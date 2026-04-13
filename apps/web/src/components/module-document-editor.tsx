import { useState } from "react";
import type { WorldModuleRecord } from "../lib/api-client";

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
      setStatus("Page saved.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to save page.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="document-card">
      <div className="document-card__header">
        <div>
          <p className="eyebrow">Document Flow</p>
          <h1>{module.title}</h1>
          <p className="document-card__meta">
            Type: {module.type} · Status: {module.status}
          </p>
        </div>
        <button type="button" onClick={() => void handleSave()} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Page"}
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
          <span className="chip chip--muted">No tags yet</span>
        )}
      </div>

      <div className="document-form">
        <label className="field-group">
          <span>Title</span>
          <input
            aria-label="Title"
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
          <span>Summary</span>
          <textarea
            aria-label="Summary"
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
          <span>Content</span>
          <textarea
            aria-label="Content"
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
