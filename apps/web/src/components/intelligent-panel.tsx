import { useState } from "react";
import type {
  AiSuggestionResult,
  ValidationIssue,
  WorldModuleRecord
} from "../lib/api-client";
import { IssueList } from "./issue-list";
import { SuggestionList } from "./suggestion-list";

export function IntelligentPanel({
  selectedModule,
  issues,
  onSelectIssue,
  onReview,
  onComplete,
  onDerive,
  onApplyField
}: {
  selectedModule: WorldModuleRecord | null;
  issues: ValidationIssue[];
  onSelectIssue(issue: ValidationIssue): void;
  onReview(): Promise<ValidationIssue[]>;
  onComplete(): Promise<AiSuggestionResult>;
  onDerive(): Promise<AiSuggestionResult>;
  onApplyField(field: string, value: string): void;
}) {
  const [result, setResult] = useState<AiSuggestionResult | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  async function runAction<T>(action: string, callback: () => Promise<T>) {
    setPendingAction(action);

    try {
      return await callback();
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <aside>
      <h2>Intelligent Panel</h2>
      <p>
        {selectedModule
          ? `Focused on ${selectedModule.title}.`
          : "Select a module to run completion or derivation."}
      </p>
      <button
        type="button"
        disabled={pendingAction !== null}
        onClick={() => {
          void runAction("review", onReview);
        }}
      >
        Run Review
      </button>
      <button
        type="button"
        disabled={selectedModule === null || pendingAction !== null}
        onClick={() => {
          void runAction("complete", async () => {
            const nextResult = await onComplete();
            setResult(nextResult);
            return nextResult;
          });
        }}
      >
        Complete Module
      </button>
      <button
        type="button"
        disabled={selectedModule === null || pendingAction !== null}
        onClick={() => {
          void runAction("derive", async () => {
            const nextResult = await onDerive();
            setResult(nextResult);
            return nextResult;
          });
        }}
      >
        Derive Drafts
      </button>
      <IssueList issues={issues} onSelect={onSelectIssue} />
      <SuggestionList result={result} onApplyField={onApplyField} />
    </aside>
  );
}
