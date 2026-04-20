import { useEffect, useState } from "react";
import { ProviderSettingsForm } from "../components/provider-settings-form";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, AppSettingsInput } from "../lib/api-client";
import { getPresetLabel, getProviderLabel, uiCopy } from "../lib/ui-copy";

const DEFAULT_FAKE_SETTINGS: AppSettingsInput = {
  provider: "fake",
  baseUrl: "https://fake.local/v1",
  model: "fake-model",
  apiKey: "local-development",
  preset: "custom",
  comfyui_url: "",
  image_model: ""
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
            preset: settings.preset,
            comfyui_url: settings.comfyui_url ?? "",
            image_model: settings.image_model ?? "",
            image_base_url: settings.image_base_url ?? "",
            image_api_key: settings.image_api_key ?? ""
          });
        }
      } catch (error) {
        if (isActive) {
          setStatus(error instanceof Error ? error.message : uiCopy.settings.loadFailed);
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
    <WorkbenchShell title={uiCopy.settings.title} section="skills">
      <section className="hero-card">
        <p className="eyebrow">{uiCopy.settings.eyebrow}</p>
        <h1>{uiCopy.settings.heading}</h1>
        <p>{uiCopy.settings.lead}</p>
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
            setStatus(uiCopy.settings.presetApplied);
          }}
          onSave={async () => {
            const saved = await api.saveSettings(form);
            setForm({
              provider: saved.provider,
              baseUrl: saved.baseUrl,
              model: saved.model,
              apiKey: saved.apiKey,
              preset: saved.preset,
              comfyui_url: saved.comfyui_url ?? "",
              image_model: saved.image_model ?? "",
              image_base_url: saved.image_base_url ?? "",
              image_api_key: saved.image_api_key ?? ""
            });
            setStatus(uiCopy.settings.saved);
          }}
        />

        <section className="settings-card settings-card--sidebar">
          <p className="eyebrow">{uiCopy.settings.currentState}</p>
          <h2>{uiCopy.settings.summary}</h2>
          {isLoading ? <p>{uiCopy.settings.loading}</p> : null}
          <dl className="settings-summary">
            <div>
              <dt>{uiCopy.fields.provider}</dt>
              <dd>{getProviderLabel(form.provider)}</dd>
            </div>
            <div>
              <dt>{uiCopy.fields.preset}</dt>
              <dd>{getPresetLabel(form.preset)}</dd>
            </div>
            <div>
              <dt>{uiCopy.fields.baseUrl}</dt>
              <dd>{form.baseUrl}</dd>
            </div>
            <div>
              <dt>{uiCopy.fields.model}</dt>
              <dd>{form.model}</dd>
            </div>
          </dl>
          <div className="settings-banner">
            <strong>{uiCopy.settings.localStorage}</strong>
            <p>{uiCopy.settings.localStorageHelp}</p>
          </div>
          {status ? <p className="inline-status">{status}</p> : null}
        </section>
      </div>
    </WorkbenchShell>
  );
}
