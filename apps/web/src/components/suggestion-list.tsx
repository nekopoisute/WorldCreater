import type { AiSuggestionResult } from "../lib/api-client";
import { getFieldLabel, getModuleTypeLabel, uiCopy } from "../lib/ui-copy";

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
        <h2>{uiCopy.module.suggestions}</h2>
        <p>{uiCopy.module.suggestionsEmptyPrompt}</p>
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
      <h2>{uiCopy.module.suggestions}</h2>
      {isEmpty ? <p>{uiCopy.module.noSuggestions}</p> : null}
      <ul>
        {result.fieldSuggestions.map((suggestion) => (
          <li key={`${suggestion.field}-${suggestion.value}`}>
            <strong>{getFieldLabel(suggestion.field)}</strong>: {suggestion.value}
            <p>{suggestion.reason}</p>
            <button
              type="button"
              onClick={() => onApplyField(suggestion.field, suggestion.value)}
            >
              {uiCopy.actions.applyTo}
              {getFieldLabel(suggestion.field)}
            </button>
          </li>
        ))}
        {result.contentSuggestions.map((suggestion) => (
          <li key={suggestion.content}>
            <strong>{uiCopy.fields.content}</strong>: {suggestion.reason}
          </li>
        ))}
        {result.referenceSuggestions.map((suggestion) => (
          <li key={suggestion.target_id}>
            <strong>{getFieldLabel("references")}</strong>: {suggestion.target_id} (
            {suggestion.reason})
          </li>
        ))}
        {result.derivedDrafts.map((draft) => (
          <li key={`${draft.type}-${draft.title}`}>
            <strong>{getModuleTypeLabel(draft.type)}</strong>: {draft.title} - {draft.summary}
          </li>
        ))}
      </ul>
    </section>
  );
}
