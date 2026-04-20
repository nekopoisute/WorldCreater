import type { ValidationIssue } from "../lib/api-client";
import { getSeverityLabel, uiCopy } from "../lib/ui-copy";

export function IssueList({
  issues,
  onSelect
}: {
  issues: ValidationIssue[];
  onSelect(issue: ValidationIssue): void;
}) {
  return (
    <section>
      <h2>{uiCopy.module.reviewIssues}</h2>
      <ul>
        {issues.map((issue) => (
          <li key={`${issue.module_id}-${issue.code}-${issue.message}`}>
            <button type="button" onClick={() => onSelect(issue)}>
              [{getSeverityLabel(issue.severity)}] {issue.message}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
