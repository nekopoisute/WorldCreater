import { useMemo, useState } from "react";
import type {
  AiSuggestionResult,
  DerivedDraft,
  ValidationIssue,
  WorldModuleRecord
} from "../lib/api-client";
import { getModuleTypeLabel, uiCopy } from "../lib/ui-copy";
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
        setStatus(uiCopy.module.reviewRefreshed);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : uiCopy.module.actionFailed);
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <aside className="inspector-card">
      <p className="eyebrow">{uiCopy.module.inspector}</p>
      <h2>{module.title}</h2>
      <p className="inspector-card__lead">{uiCopy.module.inspectorLead}</p>

      <div className="inspector-actions">
        <button
          type="button"
          disabled={pendingAction !== null}
          onClick={() => void runAction("review", onReview)}
        >
          {pendingAction === "review" ? uiCopy.actions.reviewing : uiCopy.actions.runReview}
        </button>
        <button
          type="button"
          disabled={pendingAction !== null}
          onClick={() => void runAction("complete", onComplete)}
        >
          {pendingAction === "complete" ? uiCopy.actions.completing : uiCopy.actions.completePage}
        </button>
        <button
          type="button"
          disabled={pendingAction !== null}
          onClick={() => void runAction("derive", onDerive)}
        >
          {pendingAction === "derive" ? uiCopy.actions.deriving : uiCopy.actions.deriveDrafts}
        </button>
      </div>

      {status ? <p className="inline-status">{status}</p> : null}

      <section className="inspector-section">
        {moduleIssues.length > 0 ? (
          <IssueList issues={moduleIssues} onSelect={() => undefined} />
        ) : (
          <>
            <h3>{uiCopy.module.reviewIssues}</h3>
            <p>{uiCopy.module.noReviewIssues}</p>
          </>
        )}
      </section>

      <section className="inspector-section">
        <SuggestionList result={result} onApplyField={onApplyField} />
      </section>

      <section className="inspector-section">
        <h3>{uiCopy.module.derivedDrafts}</h3>
        {result?.derivedDrafts.length ? (
          <ul className="draft-list">
            {result.derivedDrafts.map((draft) => (
              <li key={`${draft.type}-${draft.title}`}>
                <div>
                  <strong>{draft.title}</strong>
                  <p>
                    {getModuleTypeLabel(draft.type)} \u00b7 {draft.summary}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={() =>
                    void runAction(`create-${draft.title}`, async () => {
                      await onCreateDraft(draft);
                      setStatus(`${uiCopy.module.draftCreated}${draft.title}`);
                    })
                  }
                >
                  {uiCopy.actions.createDraft}
                  {draft.title}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>{uiCopy.module.derivePrompt}</p>
        )}
      </section>
    </aside>
  );
}
