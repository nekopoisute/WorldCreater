import { useEffect, useState } from "react";
import { AppShell } from "../components/app-shell";
import { ProviderSettingsForm } from "../components/provider-settings-form";
import type { ApiClient, AppSettingsInput } from "../lib/api-client";

const DEFAULT_FAKE_SETTINGS: AppSettingsInput = {
  provider: "fake",
  baseUrl: "https://fake.local/v1",
  model: "fake-model",
  apiKey: "local-development",
  preset: "custom"
};

const CRAZYROUTER_PRESET: Pick<AppSettingsInput, "provider" | "baseUrl" | "model" | "preset"> = {
  provider: "openai-compatible",
  baseUrl: "https://gateway.example/v1",
  model: "deepseek-chat",
  preset: "crazyrouter"
};

export function SettingsPage({
  api
}: {
  api: Pick<ApiClient, "getSettings" | "saveSettings">;
}) {
  const [form, setForm] = useState<AppSettingsInput>(DEFAULT_FAKE_SETTINGS);
  const [status, setStatus] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isActive = true;

    async function loadSettings() {
      try {
        const settings = await api.getSettings();

        if (isActive && settings) {
          setForm({
            provider: settings.provider,
            baseUrl: settings.baseUrl,
            model: settings.model,
            apiKey: settings.apiKey,
            preset: settings.preset
          });
        }
      } catch (error) {
        if (isActive) {
          setStatus(error instanceof Error ? error.message : "Failed to load settings.");
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadSettings();

    return () => {
      isActive = false;
    };
  }, [api]);

  return (
    <AppShell title="Settings">
      <section className="hero-card">
        <p className="eyebrow">Settings</p>
        <h1>Local AI Provider</h1>
        <p>
          Configure the OpenAI-compatible provider used for project review, module
          completion, and draft derivation.
        </p>
      </section>

      <div className="settings-grid">
        <ProviderSettingsForm
          value={form}
          onChange={setForm}
          onApplyCrazyRouterPreset={() => {
            setForm((current) => ({
              ...current,
              ...CRAZYROUTER_PRESET,
              apiKey: current.apiKey === DEFAULT_FAKE_SETTINGS.apiKey ? "" : current.apiKey
            }));
            setStatus("CrazyRouter preset applied.");
          }}
          onSave={async () => {
            const saved = await api.saveSettings(form);
            setForm({
              provider: saved.provider,
              baseUrl: saved.baseUrl,
              model: saved.model,
              apiKey: saved.apiKey,
              preset: saved.preset
            });
            setStatus("Settings saved.");
          }}
        />

        <section className="settings-card settings-card--sidebar">
          <p className="eyebrow">Current State</p>
          <h2>Connection Summary</h2>
          {isLoading ? <p>Loading saved settings...</p> : null}
          <dl className="settings-summary">
            <div>
              <dt>Provider</dt>
              <dd>{form.provider}</dd>
            </div>
            <div>
              <dt>Preset</dt>
              <dd>{form.preset}</dd>
            </div>
            <div>
              <dt>Base URL</dt>
              <dd>{form.baseUrl}</dd>
            </div>
            <div>
              <dt>Model</dt>
              <dd>{form.model}</dd>
            </div>
          </dl>
          <div className="settings-banner">
            <strong>Stored locally</strong>
            <p>Your API key stays in the local app data folder and is reused by the API.</p>
          </div>
          {status ? <p className="inline-status">{status}</p> : null}
        </section>
      </div>
    </AppShell>
  );
}
