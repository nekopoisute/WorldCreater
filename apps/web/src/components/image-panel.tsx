import { useRef, useState } from "react";
import type { ApiClient, WorldCardRecord } from "../lib/api-client";

export function ImagePanel({
  card,
  worldId,
  api,
  onChange
}: {
  card: WorldCardRecord;
  worldId: string;
  api: Pick<ApiClient, "uploadAsset" | "generateImage" | "generateImagePrompt">;
  onChange(card: WorldCardRecord): void;
}) {
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [provider, setProvider] = useState<"comfyui" | "openai-images">("comfyui");
  const [isUploading, setIsUploading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    setIsUploading(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const { url } = await api.uploadAsset(worldId, file);
      onChange({ ...card, image_url: url });
      setStatusMessage("图片已上传。");
    } catch {
      setErrorMessage("上传失败，请重试。");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleGenerate() {
    if (!prompt.trim()) {
      setErrorMessage("请输入生成提示词。");
      return;
    }

    setIsGenerating(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const { url } = await api.generateImage(worldId, {
        prompt: prompt.trim(),
        negative_prompt: negativePrompt.trim() || undefined,
        provider
      });
      onChange({ ...card, image_url: url });
      setStatusMessage("图片已生成。");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "生成失败，请检查服务是否运行。"
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function handleClearImage() {
    onChange({ ...card, image_url: undefined });
    setStatusMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleGeneratePrompt() {
    setIsGeneratingPrompt(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const { prompt: generated } = await api.generateImagePrompt(worldId, card.id);
      setPrompt(generated);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "提示词生成失败，请检查 AI 设置。"
      );
    } finally {
      setIsGeneratingPrompt(false);
    }
  }

  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">{"形象图片"}</p>
          <h2>{"图片"}</h2>
        </div>
        {card.image_url ? (
          <button
            className="wb-button wb-button--ghost wb-button--compact"
            type="button"
            onClick={handleClearImage}
          >
            {"清除图片"}
          </button>
        ) : null}
      </div>

      {statusMessage ? <p className="wb-empty">{statusMessage}</p> : null}
      {errorMessage ? (
        <p className="wb-empty" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {card.image_url ? (
        <div className="image-panel__preview">
          <img
            className="image-panel__img"
            src={card.image_url}
            alt={card.title}
          />
        </div>
      ) : (
        <p className="wb-lead">{"暂无图片。可上传本地图片或用 AI 生成。"}</p>
      )}

      <div className="image-panel__upload">
        <p className="wb-kicker">{"本地上传"}</p>
        <label className="wb-field">
          <span>{"选择图片文件"}</span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            disabled={isUploading}
            onChange={(event) => void handleUpload(event)}
          />
        </label>
        {isUploading ? (
          <p className="wb-lead">{"上传中..."}</p>
        ) : null}
      </div>

      <div className="image-panel__generate">
        <p className="wb-kicker">{"AI 生成"}</p>
        <label className="wb-field">
          <span>{"生成提示词"}</span>
          <textarea
            rows={3}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder={"描述图片内容，如：一把古老的魔法宝剑，散发蓝色光芒"}
          />
        </label>
        <div className="wb-list__actions">
          <button
            className="wb-button wb-button--ghost wb-button--compact"
            type="button"
            disabled={isGeneratingPrompt}
            onClick={() => void handleGeneratePrompt()}
          >
            {isGeneratingPrompt ? "生成中..." : "自动生成提示词"}
          </button>
        </div>
        <label className="wb-field">
          <span>{"负面提示词（可选）"}</span>
          <input
            value={negativePrompt}
            onChange={(event) => setNegativePrompt(event.target.value)}
            placeholder={"不希望出现的内容，如：模糊、低质量"}
          />
        </label>
        <label className="wb-field">
          <span>{"生成方式"}</span>
          <select
            value={provider}
            onChange={(event) =>
              setProvider(event.target.value as "comfyui" | "openai-images")
            }
          >
            <option value="comfyui">{"ComfyUI（本地）"}</option>
            <option value="openai-images">{"OpenAI 图像接口"}</option>
          </select>
        </label>
        <div className="wb-list__actions">
          <button
            className="wb-button wb-button--compact"
            type="button"
            disabled={isGenerating || !prompt.trim()}
            onClick={() => void handleGenerate()}
          >
            {isGenerating ? "生成中..." : "AI 生成图片"}
          </button>
        </div>
      </div>
    </section>
  );
}
