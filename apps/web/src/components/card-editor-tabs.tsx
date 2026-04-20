import { Link } from "react-router-dom";
import type { ApiClient, WorldCardRecord } from "../lib/api-client";
import { ImagePanel } from "./image-panel";

function readStringField(
  value: Record<string, unknown> | undefined,
  key: string
): string {
  const next = value?.[key];
  return typeof next === "string" ? next : "";
}

function setField(
  card: WorldCardRecord,
  key: string,
  value: string
): WorldCardRecord {
  return {
    ...card,
    fields: { ...card.fields, [key]: value }
  };
}

function ItemFields({
  card,
  onChange
}: {
  card: WorldCardRecord;
  onChange(card: WorldCardRecord): void;
}) {
  const f = typeof card.fields === "object" ? (card.fields as Record<string, unknown>) : {};

  return (
    <>
      <label className="wb-field">
        <span>{"类别"}</span>
        <select
          value={readStringField(f, "category")}
          onChange={(event) => onChange(setField(card, "category", event.target.value))}
        >
          <option value="">{"请选择"}</option>
          <option value="装备">{"装备"}</option>
          <option value="武器">{"武器"}</option>
          <option value="场景设施">{"场景设施"}</option>
          <option value="生活用品">{"生活用品"}</option>
          <option value="食物">{"食物"}</option>
          <option value="货币">{"货币"}</option>
          <option value="其他">{"其他"}</option>
        </select>
      </label>
      <label className="wb-field">
        <span>{"稀有度"}</span>
        <select
          value={readStringField(f, "rarity")}
          onChange={(event) => onChange(setField(card, "rarity", event.target.value))}
        >
          <option value="">{"请选择"}</option>
          <option value="普通">{"普通"}</option>
          <option value="稀有">{"稀有"}</option>
          <option value="珍贵">{"珍贵"}</option>
          <option value="传说">{"传说"}</option>
        </select>
      </label>
      <label className="wb-field">
        <span>{"材质"}</span>
        <input
          value={readStringField(f, "material")}
          onChange={(event) => onChange(setField(card, "material", event.target.value))}
          placeholder={"如：铁、木、皮革"}
        />
      </label>
      <label className="wb-field">
        <span>{"来源／产地"}</span>
        <input
          value={readStringField(f, "origin")}
          onChange={(event) => onChange(setField(card, "origin", event.target.value))}
          placeholder={"如：北境铸造坊"}
        />
      </label>
      <label className="wb-field">
        <span>{"用途说明"}</span>
        <textarea
          rows={3}
          value={readStringField(f, "function_desc")}
          onChange={(event) => onChange(setField(card, "function_desc", event.target.value))}
          placeholder={"这件物品的主要用途"}
        />
      </label>
      <label className="wb-field">
        <span>{"背景故事"}</span>
        <textarea
          rows={4}
          value={readStringField(f, "lore")}
          onChange={(event) => onChange(setField(card, "lore", event.target.value))}
          placeholder={"物品的历史与传说"}
        />
      </label>
    </>
  );
}

function FloraFields({
  card,
  onChange
}: {
  card: WorldCardRecord;
  onChange(card: WorldCardRecord): void;
}) {
  const f = typeof card.fields === "object" ? (card.fields as Record<string, unknown>) : {};

  return (
    <>
      <label className="wb-field">
        <span>{"种类"}</span>
        <select
          value={readStringField(f, "category")}
          onChange={(event) => onChange(setField(card, "category", event.target.value))}
        >
          <option value="">{"请选择"}</option>
          <option value="植物">{"植物"}</option>
          <option value="动物">{"动物"}</option>
          <option value="菌类">{"菌类"}</option>
          <option value="矿物">{"矿物"}</option>
          <option value="其他">{"其他"}</option>
        </select>
      </label>
      <label className="wb-field">
        <span>{"栖息地／生长环境"}</span>
        <input
          value={readStringField(f, "habitat")}
          onChange={(event) => onChange(setField(card, "habitat", event.target.value))}
          placeholder={"如：深林、沼泽、雪山"}
        />
      </label>
      <label className="wb-field">
        <span>{"外观特征"}</span>
        <textarea
          rows={3}
          value={readStringField(f, "traits")}
          onChange={(event) => onChange(setField(card, "traits", event.target.value))}
          placeholder={"外形、颜色、尺寸等"}
        />
      </label>
      <label className="wb-field">
        <span>{"用途／价值"}</span>
        <textarea
          rows={3}
          value={readStringField(f, "uses")}
          onChange={(event) => onChange(setField(card, "uses", event.target.value))}
          placeholder={"药用、食用、材料等"}
        />
      </label>
      <label className="wb-field">
        <span>{"危险级别"}</span>
        <select
          value={readStringField(f, "danger_level")}
          onChange={(event) => onChange(setField(card, "danger_level", event.target.value))}
        >
          <option value="">{"请选择"}</option>
          <option value="安全">{"安全"}</option>
          <option value="低危">{"低危"}</option>
          <option value="危险">{"危险"}</option>
          <option value="剧毒">{"剧毒"}</option>
        </select>
      </label>
      <label className="wb-field">
        <span>{"传说／故事"}</span>
        <textarea
          rows={4}
          value={readStringField(f, "lore")}
          onChange={(event) => onChange(setField(card, "lore", event.target.value))}
          placeholder={"与该生物有关的传说"}
        />
      </label>
    </>
  );
}

const IMAGE_SUPPORTED_TYPES = new Set(["item", "flora", "character", "faction", "region"]);

export function CardEditorTabs({
  card,
  returnTo,
  saveMessage,
  saveError,
  isSaving,
  worldId,
  api,
  onChange,
  onSave
}: {
  card: WorldCardRecord;
  returnTo: string;
  saveMessage: string;
  saveError: string;
  isSaving: boolean;
  worldId: string;
  api: Pick<ApiClient, "uploadAsset" | "generateImage" | "generateImagePrompt">;
  onChange(card: WorldCardRecord): void;
  onSave(card: WorldCardRecord): Promise<void>;
}) {
  const basics =
    card.fields.basics && typeof card.fields.basics === "object"
      ? (card.fields.basics as Record<string, unknown>)
      : {};
  const storyRole =
    card.fields.story_role && typeof card.fields.story_role === "object"
      ? (card.fields.story_role as Record<string, unknown>)
      : {};

  const isItemType = card.type === "item" || card.type === "flora";

  return (
    <>
      <div className="character-page-layout">
        <section className="wb-card">
          <div className="wb-section-heading">
            <div>
              <p className="wb-kicker">{"设定卡编辑"}</p>
              <h2>{card.title || card.type}</h2>
            </div>
            <div className="wb-list__actions">
              <Link className="wb-button" to={returnTo}>
                {"返回列表"}
              </Link>
              <button
                className="wb-button"
                onClick={() => void onSave(card)}
                type="button"
                disabled={isSaving}
              >
                {isSaving ? "保存中..." : "保存卡片"}
              </button>
            </div>
          </div>

          {saveMessage ? <p className="wb-empty">{saveMessage}</p> : null}
          {saveError ? (
            <p className="wb-empty" role="alert">
              {saveError}
            </p>
          ) : null}

          <div className="workspace-form">
            {!isItemType ? (
              <label className="wb-field">
                <span>{"Name"}</span>
                <input
                  value={readStringField(basics, "name")}
                  onChange={(event) =>
                    onChange({
                      ...card,
                      fields: {
                        ...card.fields,
                        basics: {
                          ...basics,
                          name: event.target.value
                        }
                      }
                    })
                  }
                />
              </label>
            ) : null}

            <label className="wb-field">
              <span>{"名称"}</span>
              <input
                value={card.title}
                onChange={(event) => onChange({ ...card, title: event.target.value })}
              />
            </label>

            <label className="wb-field">
              <span>{"简介"}</span>
              <textarea
                rows={4}
                value={card.summary}
                onChange={(event) => onChange({ ...card, summary: event.target.value })}
              />
            </label>

            {!isItemType ? (
              <label className="wb-field">
                <span>{"Story Role"}</span>
                <textarea
                  rows={4}
                  value={readStringField(storyRole, "function")}
                  onChange={(event) =>
                    onChange({
                      ...card,
                      fields: {
                        ...card.fields,
                        story_role: {
                          ...storyRole,
                          function: event.target.value
                        }
                      }
                    })
                  }
                />
              </label>
            ) : null}

            {card.type === "item" ? (
              <ItemFields card={card} onChange={onChange} />
            ) : null}

            {card.type === "flora" ? (
              <FloraFields card={card} onChange={onChange} />
            ) : null}
          </div>
        </section>

        {IMAGE_SUPPORTED_TYPES.has(card.type) ? (
          <div className="character-page-layout__sidebar">
            <ImagePanel
              card={card}
              worldId={worldId}
              api={api}
              onChange={onChange}
              onSave={async (updated) => {
                await onSave(updated);
                return updated;
              }}
            />
          </div>
        ) : null}
      </div>
    </>
  );
}
