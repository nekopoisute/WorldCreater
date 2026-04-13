import type { AiSuggestionResult } from "../lib/api-client";

export function SuggestionList({
  result,
  onApplyField
}: {
  result: AiSuggestionResult | null;
  onApplyField(field: string, value: string): void;
}) {
  if (!result) {
    return (
      <section>
        <h2>Suggestions</h2>
        <p>Run completion or derivation to inspect AI suggestions.</p>
      </section>
    );
  }

  const isEmpty =
    result.fieldSuggestions.length === 0 &&
    result.contentSuggestions.length === 0 &&
    result.referenceSuggestions.length === 0 &&
    result.derivedDrafts.length === 0;

  return (
    <section>
      <h2>Suggestions</h2>
      {isEmpty ? <p>No suggestions available for the current module.</p> : null}
      <ul>
        {result.fieldSuggestions.map((suggestion) => (
          <li key={`${suggestion.field}-${suggestion.value}`}>
            <strong>{suggestion.field}</strong>: {suggestion.value}
            <p>{suggestion.reason}</p>
            <button
              type="button"
              onClick={() => onApplyField(suggestion.field, suggestion.value)}
            >
              Apply {suggestion.field}
            </button>
          </li>
        ))}
        {result.contentSuggestions.map((suggestion) => (
          <li key={suggestion.content}>
            <strong>content</strong>: {suggestion.reason}
          </li>
        ))}
        {result.referenceSuggestions.map((suggestion) => (
          <li key={suggestion.target_id}>
            <strong>reference</strong>: {suggestion.target_id} ({suggestion.reason})
          </li>
        ))}
        {result.derivedDrafts.map((draft) => (
          <li key={`${draft.type}-${draft.title}`}>
            <strong>{draft.type}</strong>: {draft.title} - {draft.summary}
          </li>
        ))}
      </ul>
    </section>
  );
}
