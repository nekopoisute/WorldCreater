import { useState } from "react";
import type { AppSettingsInput } from "../lib/api-client";

export function ProviderSettingsForm({
  value,
  onChange,
  onApplyCrazyRouterPreset,
  onSave
}: {
  value: AppSettingsInput;
  onChange(value: AppSettingsInput): void;
  onApplyCrazyRouterPreset(): void;
  onSave(): Promise<void>;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const isOpenAiCompatible = value.provider === "openai-compatible";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);

    try {
      await onSave();
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="settings-card">
      <p className="eyebrow">Provider</p>
      <h2>LLM Connection</h2>
      <p className="settings-card__lead">
        Store your provider settings locally. Atlas Studio uses them for completion,
        derivation, and project review.
      </p>

      <form className="settings-form" onSubmit={handleSubmit}>
        <label className="field-group">
          <span>Provider</span>
          <select
            aria-label="Provider"
            value={value.provider}
            onChange={(event) =>
              onChange({
                ...value,
                provider: event.target.value as AppSettingsInput["provider"],
                preset: event.target.value === "openai-compatible" ? value.preset : "custom"
              })
            }
          >
            <option value="fake">Fake Provider</option>
            <option value="openai-compatible">OpenAI-Compatible</option>
          </select>
        </label>

        <div className="button-row">
          <button type="button" className="button-secondary" onClick={onApplyCrazyRouterPreset}>
            Use CrazyRouter Preset
          </button>
          <p className="helper-text">
            Fills an OpenAI-compatible base URL and model so you only need to add your
            key.
          </p>
        </div>

        {isOpenAiCompatible ? (
          <>
            <label className="field-group">
              <span>Base URL</span>
              <input
                aria-label="Base URL"
                value={value.baseUrl}
                onChange={(event) =>
                  onChange({
                    ...value,
                    baseUrl: event.target.value
                  })
                }
              />
            </label>

            <label className="field-group">
              <span>Model</span>
              <input
                aria-label="Model"
                value={value.model}
                onChange={(event) =>
                  onChange({
                    ...value,
                    model: event.target.value
                  })
                }
              />
            </label>

            <label className="field-group">
              <span>API Key</span>
              <input
                aria-label="API Key"
                type="password"
                value={value.apiKey}
                onChange={(event) =>
                  onChange({
                    ...value,
                    apiKey: event.target.value
                  })
                }
              />
            </label>
          </>
        ) : (
          <div className="settings-banner">
            <strong>Local fake provider is active.</strong>
            <p>Use it for UI testing without sending any real model traffic.</p>
          </div>
        )}

        <div className="button-row">
          <button type="submit" disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Settings"}
          </button>
          <span className="helper-text">Preset: {value.preset}</span>
        </div>
      </form>
    </section>
  );
}
