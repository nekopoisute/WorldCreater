import { useEffect, useRef, useState } from "react";
import { AttributeRadar } from "./attribute-radar";
import { CharacterGridInventoryPanel } from "./character-grid-inventory-panel";
import { CharacterSkillTree } from "./character-skill-tree";
import { ImagePanel } from "./image-panel";
import { RelationshipListEditor } from "./relationship-list-editor";
import type {
  ApiClient,
  CharacterProfileRecord,
  CharacterSkillRecord,
  DimensionRecordRecord,
  EntityIndexEntryRecord,
  WorldCardRecord
} from "../lib/api-client";

function arrayToTagString(arr: string[]): string {
  return arr.join(", ");
}

function tagStringToArray(str: string): string[] {
  return str
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CharacterProfileEditor({
  character,
  entityOptions,
  skillOptions,
  cards,
  dimensions,
  worldId,
  api,
  onChange,
  onSave
}: {
  character: CharacterProfileRecord;
  entityOptions: EntityIndexEntryRecord[];
  skillOptions: CharacterSkillRecord[];
  cards: WorldCardRecord[];
  dimensions: DimensionRecordRecord[];
  worldId: string;
  api: Pick<ApiClient, "uploadAsset" | "generateImage" | "generateImagePrompt">;
  onChange(character: CharacterProfileRecord): void;
  onSave(character: CharacterProfileRecord): Promise<CharacterProfileRecord>;
}) {
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const latestCharacterRef = useRef(character);
  const inventorySaveRequestRef = useRef(0);

  useEffect(() => {
    latestCharacterRef.current = character;
  }, [character]);

  async function handleSave() {
    setIsSaving(true);
    setStatusMessage("");
    setErrorMessage("");

    try {
      const savedCharacter = await onSave(latestCharacterRef.current);
      latestCharacterRef.current = savedCharacter;
      onChange(savedCharacter);
      setStatusMessage("角色档案已铭刻。");
    } catch {
      setErrorMessage("铭刻失败，请重试。");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleInventoryAutoSave(nextCharacter: CharacterProfileRecord) {
    const requestId = inventorySaveRequestRef.current + 1;
    inventorySaveRequestRef.current = requestId;
    latestCharacterRef.current = nextCharacter;
    onChange(nextCharacter);
    setStatusMessage("背包保存中...");
    setErrorMessage("");

    try {
      const savedCharacter = await onSave(nextCharacter);

      if (inventorySaveRequestRef.current !== requestId) {
        return;
      }

      latestCharacterRef.current = savedCharacter;
      onChange(savedCharacter);
      setStatusMessage("背包已自动保存。");
    } catch {
      if (inventorySaveRequestRef.current !== requestId) {
        return;
      }

      setErrorMessage("背包自动保存失败，请重试。");
    }
  }

  // Adapt character record to WorldCardRecord shape for ImagePanel
  const imageCardProxy: WorldCardRecord = {
    id: character.id,
    type: "character",
    title: character.name,
    summary: character.summary,
    image_url: character.image_url,
    tags: [],
    status: character.status,
    fields: {},
    references: [],
    source: { kind: "user", created_at: character.created_at }
  };

  return (
    <div className="workbench-stack">
      <div className="character-page-layout">
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">{"角色档案"}</p>
            <h1 className="character-profile-editor__title">{character.name}</h1>
          </div>
          <button
            className="wb-button"
            type="button"
            disabled={isSaving}
            onClick={() => void handleSave()}
          >
            {isSaving ? "保存中..." : "保存角色"}
          </button>
        </div>

        {statusMessage ? <p className="wb-empty">{statusMessage}</p> : null}
        {errorMessage ? (
          <p className="wb-empty" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {/* Row 1: Basic Info | Attributes */}
        <div className="character-layout">
          <section className="character-subsection">
            <h2>{"基础属性"}</h2>
            <p className="wb-hint">{"角色的核心身份信息，影响世界对其的认知与互动。"}</p>

            <label className="wb-field wb-field--required">
              <span>{"角色名"}</span>
              <input
                value={character.name}
                onChange={(event) =>
                  onChange({ ...character, name: event.target.value })
                }
              />
            </label>

            <label className="wb-field">
              <span>{"年龄"}</span>
              <input
                type="text"
                value={character.basics.age}
                onChange={(event) =>
                  onChange({ ...character, basics: { ...character.basics, age: event.target.value } })
                }
                placeholder={"填写年龄"}
              />
            </label>

            <label className="wb-field">
              <span>{"性别"}</span>
              <select
                value={character.basics.gender}
                onChange={(event) =>
                  onChange({ ...character, basics: { ...character.basics, gender: event.target.value } })
                }
              >
                <option value="">{"请选择"}</option>
                <option value="男">{"男"}</option>
                <option value="女">{"女"}</option>
                <option value="其他">{"其他"}</option>
                <option value="未知">{"未知"}</option>
              </select>
            </label>

            <label className="wb-field">
              <span>{"种族／族群"}</span>
              <input
                value={character.basics.race_or_type}
                onChange={(event) =>
                  onChange({ ...character, basics: { ...character.basics, race_or_type: event.target.value } })
                }
                placeholder={"角色所属族群"}
              />
            </label>

            <label className="wb-field">
              <span>{"职业／身份"}</span>
              <input
                value={character.basics.identity}
                onChange={(event) =>
                  onChange({ ...character, basics: { ...character.basics, identity: event.target.value } })
                }
                placeholder={"角色职业，社会身份定位"}
              />
            </label>

            <label className="wb-field">
              <span>{"身份标签"}</span>
              <input
                value={arrayToTagString(character.basics.aliases)}
                onChange={(event) =>
                  onChange({
                    ...character,
                    basics: {
                      ...character.basics,
                      aliases: tagStringToArray(event.target.value)
                    }
                  })
                }
                placeholder={"用逗号分隔，如：勇敢, 智慧, 阴险"}
              />
            </label>
          </section>

          <section className="character-subsection">
            <h2>{"六维属性"}</h2>
            <p className="wb-hint">{"1–3 偏弱 · 4–7 中等 · 8–10 卓越"}</p>
            <AttributeRadar
              attributes={character.attributes}
              onChange={(attributes) => onChange({ ...character, attributes })}
            />
          </section>
        </div>

        {/* Row 2: Character Introduction */}
        <section className="character-subsection">
          <h2>{"角色背景"}</h2>
          <p className="wb-hint">{"背景塑造深度，动机驱动命运，性格决定抉择。"}</p>
          <div className="character-layout">
            <div className="character-subsection">
              <label className="wb-field wb-field--required">
                <span>{"简短介绍"}</span>
                <textarea
                  rows={3}
                  value={character.summary}
                  onChange={(event) => onChange({ ...character, summary: event.target.value })}
                  placeholder={"用一两句话勾勒角色的核心轮廓"}
                />
              </label>

              <label className="wb-field">
                <span>{"性格描述"}</span>
                <textarea
                  rows={3}
                  value={arrayToTagString(character.personality.traits)}
                  onChange={(event) =>
                    onChange({
                      ...character,
                      personality: {
                        ...character.personality,
                        traits: tagStringToArray(event.target.value)
                      }
                    })
                  }
                  placeholder={"优势与缺点，用逗号分隔，如：善良, 冲动, 执着"}
                />
              </label>

              <label className="wb-field">
                <span>{"重要经历"}</span>
                <textarea
                  rows={4}
                  value={character.background.history}
                  onChange={(event) =>
                    onChange({
                      ...character,
                      background: { ...character.background, history: event.target.value }
                    })
                  }
                  placeholder={"成长或转折事件的简述"}
                />
              </label>
            </div>

            <div className="character-subsection">
              <label className="wb-field">
                <span>{"动机与目标"}</span>
                <textarea
                  rows={3}
                  value={character.personality.core_desire}
                  onChange={(event) =>
                    onChange({
                      ...character,
                      personality: { ...character.personality, core_desire: event.target.value }
                    })
                  }
                  placeholder={"角色驱动行为的核心目标"}
                />
              </label>

              <label className="wb-field">
                <span>{"信念与价值"}</span>
                <textarea
                  rows={3}
                  value={character.personality.belief}
                  onChange={(event) =>
                    onChange({
                      ...character,
                      personality: { ...character.personality, belief: event.target.value }
                    })
                  }
                  placeholder={"角色核心信仰和原则"}
                />
              </label>
            </div>
          </div>
        </section>

        {/* Row 3: Relationships */}
        <RelationshipListEditor
          entityOptions={entityOptions}
          relationships={character.relationships}
          onChange={(relationships) => onChange({ ...character, relationships })}
        />
      </section>

      <div className="character-page-layout__sidebar">
        {/* Image panel */}
        <ImagePanel
          card={imageCardProxy}
          worldId={worldId}
          api={api}
          promptTarget={{ kind: "character", id: character.id }}
          onChange={(updatedCard) =>
            onChange({ ...character, image_url: updatedCard.image_url })
          }
          onSave={async (updatedCard) => {
            const savedCharacter = await onSave({
              ...latestCharacterRef.current,
              image_url: updatedCard.image_url
            });
            latestCharacterRef.current = savedCharacter;
            onChange(savedCharacter);

            return {
              ...updatedCard,
              title: savedCharacter.name,
              summary: savedCharacter.summary,
              image_url: savedCharacter.image_url
            };
          }}
        />
      </div>
      </div>

      <CharacterGridInventoryPanel
        character={character}
        cards={cards}
        entityOptions={entityOptions}
        dimensions={dimensions}
        worldId={worldId}
        onChange={(nextCharacter) => {
          void handleInventoryAutoSave(nextCharacter);
        }}
      />

      {/* Skill tree */}
      <CharacterSkillTree
        character={character}
        allSkills={skillOptions}
        worldId={worldId}
        onChange={onChange}
      />
    </div>
  );
}
