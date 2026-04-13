import { useMemo, useState } from "react";
import type {
  AiSuggestionResult,
  DerivedDraft,
  ValidationIssue,
  WorldModuleRecord
} from "../lib/api-client";
import { IssueList } from "./issue-list";
import { SuggestionList } from "./suggestion-list";

export function PageInspector({
  module,
  issues,
  result,
  onReview,
  onComplete,
  onDerive,
  onApplyField,
  onCreateDraft
}: {
  module: WorldModuleRecord;
  issues: ValidationIssue[];
  result: AiSuggestionResult | null;
  onReview(): Promise<void>;
  onComplete(): Promise<void>;
  onDerive(): Promise<void>;
  onApplyField(field: string, value: string): void;
  onCreateDraft(draft: DerivedDraft): Promise<void>;
}) {
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");

  const moduleIssues = useMemo(
    () => issues.filter((issue) => issue.module_id === module.id),
    [issues, module.id]
  );

  async function runAction(action: string, callback: () => Promise<void>) {
    setPendingAction(action);
    setStatus("");

    try {
      await callback();
      if (action === "review") {
        setStatus("Review refreshed.");
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <aside className="inspector-card">
      <p className="eyebrow">Inspector</p>
      <h2>{module.title}</h2>
      <p className="inspector-card__lead">
        Run project review, complete this page, or spin out derived drafts without
        leaving the document.
      </p>

      <div className="inspector-actions">
        <button
          type="button"
          disabled={pendingAction !== null}
          onClick={() => void runAction("review", onReview)}
        >
          {pendingAction === "review" ? "Reviewing..." : "Run Review"}
        </button>
        <button
          type="button"
          disabled={pendingAction !== null}
          onClick={() => void runAction("complete", onComplete)}
        >
          {pendingAction === "complete" ? "Completing..." : "Complete Module"}
        </button>
        <button
          type="button"
          disabled={pendingAction !== null}
          onClick={() => void runAction("derive", onDerive)}
        >
          {pendingAction === "derive" ? "Deriving..." : "Derive Drafts"}
        </button>
      </div>

      {status ? <p className="inline-status">{status}</p> : null}

      <section className="inspector-section">
        {moduleIssues.length > 0 ? (
          <IssueList issues={moduleIssues} onSelect={() => undefined} />
        ) : (
          <>
            <h3>Review Issues</h3>
            <p>No review issues for this page yet.</p>
          </>
        )}
      </section>

      <section className="inspector-section">
        <SuggestionList result={result} onApplyField={onApplyField} />
      </section>

      <section className="inspector-section">
        <h3>Derived Drafts</h3>
        {result?.derivedDrafts.length ? (
          <ul className="draft-list">
            {result.derivedDrafts.map((draft) => (
              <li key={`${draft.type}-${draft.title}`}>
                <div>
                  <strong>{draft.title}</strong>
                  <p>
                    {draft.type} · {draft.summary}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={() =>
                    void runAction(`create-${draft.title}`, async () => {
                      await onCreateDraft(draft);
                      setStatus(`Draft created: ${draft.title}`);
                    })
                  }
                >
                  Create Draft: {draft.title}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Run derivation to generate linked pages from this document.</p>
        )}
      </section>
    </aside>
  );
}
