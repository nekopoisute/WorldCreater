import { useState } from "react";
import type { AppSettingsInput } from "../lib/api-client";
import { getPresetLabel, uiCopy } from "../lib/ui-copy";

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
      <p className="eyebrow">{uiCopy.settings.providerEyebrow}</p>
      <h2>{uiCopy.settings.connectionHeading}</h2>
      <p className="settings-card__lead">{uiCopy.settings.connectionLead}</p>

      <form className="settings-form" onSubmit={handleSubmit}>
        <label className="field-group">
          <span>{uiCopy.fields.provider}</span>
          <select
            aria-label={uiCopy.fields.provider}
            value={value.provider}
            onChange={(event) =>
              onChange({
                ...value,
                provider: event.target.value as AppSettingsInput["provider"],
                preset: event.target.value === "openai-compatible" ? value.preset : "custom"
              })
            }
          >
            <option value="fake">{uiCopy.settings.fakeProviderActive}</option>
            <option value="openai-compatible">OpenAI \u517c\u5bb9\u63a5\u53e3</option>
          </select>
        </label>

        <div className="button-row">
          <button type="button" className="button-secondary" onClick={onApplyCrazyRouterPreset}>
            {uiCopy.actions.applyCrazyRouterPreset}
          </button>
          <p className="helper-text">{uiCopy.settings.crazyRouterHelp}</p>
        </div>

        {isOpenAiCompatible ? (
          <>
            <label className="field-group">
              <span>{uiCopy.fields.baseUrl}</span>
              <input
                aria-label={uiCopy.fields.baseUrl}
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
              <span>{uiCopy.fields.model}</span>
              <input
                aria-label={uiCopy.fields.model}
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
              <span>{uiCopy.fields.apiKey}</span>
              <input
                aria-label={uiCopy.fields.apiKey}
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
            <strong>{uiCopy.settings.fakeProviderActive}</strong>
            <p>{uiCopy.settings.fakeProviderHelp}</p>
          </div>
        )}

        <div className="settings-banner">
          <strong>{"图像生成配置"}</strong>
          <p>{"配置 ComfyUI 和 OpenAI 图像生成接口，用于为道具、生物等卡片生成图片。"}</p>
        </div>

        <label className="field-group">
          <span>{"ComfyUI 地址"}</span>
          <input
            value={value.comfyui_url ?? "http://127.0.0.1:8188"}
            onChange={(event) =>
              onChange({ ...value, comfyui_url: event.target.value })
            }
            placeholder={"http://127.0.0.1:8188"}
          />
        </label>

        <label className="field-group">
          <span>{"图像生成模型（OpenAI）"}</span>
          <input
            value={value.image_model ?? ""}
            onChange={(event) =>
              onChange({ ...value, image_model: event.target.value })
            }
            placeholder={"如：dall-e-3"}
          />
        </label>

        <label className="field-group">
          <span>{"图像 API 地址（可选）"}</span>
          <input
            value={value.image_base_url ?? ""}
            onChange={(event) =>
              onChange({ ...value, image_base_url: event.target.value || undefined })
            }
            placeholder={"留空则使用上方 LLM 地址"}
          />
        </label>

        <label className="field-group">
          <span>{"图像 API Key（可选）"}</span>
          <input
            type="password"
            value={value.image_api_key ?? ""}
            onChange={(event) =>
              onChange({ ...value, image_api_key: event.target.value || undefined })
            }
            placeholder={"留空则使用上方 LLM Key"}
          />
        </label>

        <div className="button-row">
          <button type="submit" disabled={isSaving}>
            {isSaving ? uiCopy.actions.saving : uiCopy.actions.saveSettings}
          </button>
          <span className="helper-text">
            {uiCopy.fields.preset}\uff1a{getPresetLabel(value.preset)}
          </span>
        </div>
      </form>
    </section>
  );
}
