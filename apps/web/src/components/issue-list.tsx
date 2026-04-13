import type { ValidationIssue } from "../lib/api-client";

export function IssueList({
  issues,
  onSelect
}: {
  issues: ValidationIssue[];
  onSelect(issue: ValidationIssue): void;
}) {
  return (
    <section>
      <h2>Review Issues</h2>
      <ul>
        {issues.map((issue) => (
          <li key={`${issue.module_id}-${issue.code}-${issue.message}`}>
            <button type="button" onClick={() => onSelect(issue)}>
              [{issue.severity}] {issue.message}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
