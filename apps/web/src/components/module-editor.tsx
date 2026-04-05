import { useEffect, useState } from "react";
import type { WorldModuleRecord } from "../lib/api-client";

export function ModuleEditor({
  module,
  onSave
}: {
  module: WorldModuleRecord | null;
  onSave(module: WorldModuleRecord): Promise<void>;
}) {
  const [draft, setDraft] = useState<WorldModuleRecord | null>(module);

  useEffect(() => {
    setDraft(module);
  }, [module]);

  if (!draft) {
    return <section>Select a module to edit.</section>;
  }

  return (
    <section>
      <label>
        Title
        <input
          aria-label="Title"
          value={draft.title}
          onChange={(event) =>
            setDraft({ ...draft, title: event.target.value })
          }
        />
      </label>
      <label>
        Summary
        <textarea
          aria-label="Summary"
          value={draft.summary}
          onChange={(event) =>
            setDraft({ ...draft, summary: event.target.value })
          }
        />
      </label>
      <label>
        Content
        <textarea
          aria-label="Content"
          value={draft.content}
          onChange={(event) =>
            setDraft({ ...draft, content: event.target.value })
          }
        />
      </label>
      <button type="button" onClick={() => onSave(draft)}>
        Save Module
      </button>
    </section>
  );
}
