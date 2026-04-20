import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, CharacterProfileRecord } from "../lib/api-client";

function createBlankCharacter(characterId: string, createdAt: string): CharacterProfileRecord {
  return {
    id: characterId,
    kind: "character",
    name: "未命名人物",
    summary: "",
    status: "draft",
    basics: {
      aliases: [],
      gender: "",
      age: "",
      identity: "",
      faction_ids: [],
      origin_region_id: null,
      race_or_type: ""
    },
    appearance: {
      description: "",
      body_shape: "",
      outfit: "",
      signature_items: [],
      habits: ""
    },
    personality: {
      traits: [],
      core_desire: "",
      core_fear: "",
      belief: "",
      weakness: "",
      core_conflict: ""
    },
    background: {
      history: "",
      key_events: [],
      trauma_or_turning_points: [],
      current_position_origin: ""
    },
    relationships: [],
    attributes: {
      strength: 0,
      constitution: 0,
      technique: 0,
      intelligence: 0,
      faith: 0,
      charisma: 0
    },
    current_state: {
      physical_state: "",
      mental_state: "",
      disability_or_abnormality: "",
      current_situation: ""
    },
    knowledge_bindings: [],
    grid_inventory: {
      version: 1,
      containers: [
        {
          id: "field-kit",
          title: "随身物品栏",
          kind: "items",
          columns: 8,
          rows: 6,
          note: ""
        },
        {
          id: "knowledge-archive",
          title: "知识库",
          kind: "knowledge",
          columns: 10,
          rows: 10,
          note: ""
        }
      ],
      entries: []
    },
    resources: {
      wealth: ""
    },
    vitals: {
      hp_current: 0,
      hp_max: 0,
      mp_current: 0,
      mp_max: 0
    },
    skills: [],
    inventory: [],
    created_at: createdAt,
    updated_at: createdAt
  };
}

export function CharacterLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listCharacters" | "saveCharacter" | "deleteEntity">;
}) {
  const { worldId = "" } = useParams();
  const navigate = useNavigate();
  const [characters, setCharacters] = useState<CharacterProfileRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);

  useEffect(() => {
    let isActive = true;

    void api
      .listCharacters(worldId)
      .then((loadedCharacters) => {
        if (!isActive) {
          return;
        }

        setCharacters(loadedCharacters);
      })
      .catch(() => {
        if (!isActive) {
          return;
        }

        setErrorMessage("加载人物档案失败，请刷新后重试。");
      });

    return () => {
      isActive = false;
    };
  }, [api, worldId]);

  const visibleCharacterIds = useMemo(
    () => characters.map((character) => character.id),
    [characters]
  );
  const selectedVisibleIds = selectedIds.filter((id) => visibleCharacterIds.includes(id));
  const isAllVisibleSelected =
    characters.length > 0 && selectedVisibleIds.length === visibleCharacterIds.length;

  const clearFeedback = () => {
    setStatusMessage("");
    setErrorMessage("");
  };

  const handleCreate = async () => {
    clearFeedback();
    setIsDeleteConfirmVisible(false);
    setIsCreating(true);

    try {
      const createdAt = new Date().toISOString();
      const characterId = `character-${Date.now()}`;
      const nextCharacter = createBlankCharacter(characterId, createdAt);

      const savedCharacter = await api.saveCharacter(worldId, nextCharacter);
      setCharacters((current) => [...current, savedCharacter]);
      navigate(`/worlds/${worldId}/characters/${savedCharacter.id}`);
    } catch {
      setErrorMessage("创建人物档案失败，请重试。");
    } finally {
      setIsCreating(false);
    }
  };

  const toggleSelection = (characterId: string, checked: boolean) => {
    setSelectedIds((current) => {
      if (checked) {
        return current.includes(characterId) ? current : [...current, characterId];
      }

      return current.filter((entry) => entry !== characterId);
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(visibleCharacterIds);
      return;
    }

    setSelectedIds([]);
  };

  const confirmDeleteSelection = async () => {
    if (selectedVisibleIds.length === 0) {
      return;
    }

    clearFeedback();
    setIsDeleting(true);

    try {
      await Promise.all(
        selectedVisibleIds.map((characterId) => api.deleteEntity(worldId, "character", characterId))
      );
      setCharacters((current) =>
        current.filter((character) => !selectedVisibleIds.includes(character.id))
      );
      setSelectedIds([]);
      setIsDeleteConfirmVisible(false);
      setStatusMessage(`已删除 ${selectedVisibleIds.length} 份人物档案。`);
    } catch {
      setErrorMessage("删除人物档案失败，请重试。");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <WorkbenchShell title="人物档案" worldId={worldId} section="characters">
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">人物</p>
            <h1>人物档案</h1>
          </div>
          <button
            className="wb-button"
            onClick={() => void handleCreate()}
            type="button"
            disabled={isCreating}
          >
            {isCreating ? "创建中..." : "新建人物档案"}
          </button>
        </div>

        {statusMessage ? <p className="wb-empty">{statusMessage}</p> : null}
        {errorMessage ? (
          <p className="wb-empty" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {characters.length > 0 ? (
          <div className="wb-list__actions">
            <label>
              <input
                type="checkbox"
                aria-label="全选"
                checked={isAllVisibleSelected}
                onChange={(event) => toggleSelectAll(event.target.checked)}
              />
              全选
            </label>
            <button
              className="wb-button wb-button--danger wb-button--compact"
              type="button"
              disabled={selectedVisibleIds.length === 0 || isDeleting}
              onClick={() => {
                clearFeedback();
                setIsDeleteConfirmVisible(true);
              }}
            >
              删除所选
            </button>
          </div>
        ) : null}

        {isDeleteConfirmVisible && selectedVisibleIds.length > 0 ? (
          <div className="wb-list__actions">
            <span>{`确认删除 ${selectedVisibleIds.length} 份人物档案？`}</span>
            <button
              className="wb-button wb-button--danger"
              type="button"
              disabled={isDeleting}
              onClick={() => void confirmDeleteSelection()}
            >
              {isDeleting ? "删除中..." : "确认删除"}
            </button>
            <button
              className="wb-button"
              type="button"
              disabled={isDeleting}
              onClick={() => setIsDeleteConfirmVisible(false)}
            >
              取消
            </button>
          </div>
        ) : null}

        <ul className="wb-list">
          {characters.length === 0 ? (
            <li>还没有人物档案。</li>
          ) : (
            characters.map((character) => (
              <li key={character.id}>
                <label>
                  <input
                    type="checkbox"
                    aria-label={`选择 ${character.name}`}
                    checked={selectedVisibleIds.includes(character.id)}
                    onChange={(event) => toggleSelection(character.id, event.target.checked)}
                  />
                </label>
                <Link to={`/worlds/${worldId}/characters/${character.id}`}>{character.name}</Link>
                <span>{character.summary || "暂时还没有人物介绍。"}</span>
                <div className="wb-list__actions">
                  <Link to={`/worlds/${worldId}/characters/${character.id}`}>编辑</Link>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </WorkbenchShell>
  );
}
