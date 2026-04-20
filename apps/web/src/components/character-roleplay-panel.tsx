import { useEffect, useMemo, useState } from "react";
import type {
  ApiClient,
  CharacterDialogueListOptions,
  CharacterDialogueMetadataRecord,
  CharacterDialogueRecord,
  CharacterDialogueSummaryRecord,
  CharacterProfileRecord,
  CharacterRoleplayDebugRecord,
  EntityIndexEntryRecord
} from "../lib/api-client";
import { EntityAvatar } from "./entity-avatar";

type DialogueField = "title" | "scene" | "time_label" | "participants";

type DialogueDraft = Pick<
  CharacterDialogueMetadataRecord,
  "title" | "scene" | "time_label" | "participants" | "story_direction"
> & {
  auto_turn_limit: string;
};

const EMPTY_DIALOGUE_DRAFT: DialogueDraft = {
  title: "",
  scene: "",
  time_label: "",
  participants: "",
  story_direction: "",
  auto_turn_limit: "8"
};

const RECENT_DIALOGUE_LIMIT = 20;
const SEARCH_DIALOGUE_LIMIT = 50;

export function CharacterRoleplayPanel({
  worldId,
  character,
  entityOptions,
  api
}: {
  worldId: string;
  character: CharacterProfileRecord;
  entityOptions: EntityIndexEntryRecord[];
  api: Pick<
    ApiClient,
    | "listCharacterDialogues"
    | "getCharacterDialogue"
    | "createCharacterDialogue"
    | "deleteCharacterDialogue"
    | "roleplayWithCharacter"
  >;
}) {
  const [dialogueDraft, setDialogueDraft] = useState<DialogueDraft>(EMPTY_DIALOGUE_DRAFT);
  const [dialogueSearch, setDialogueSearch] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [draftAction, setDraftAction] = useState("");
  const [draftSpeech, setDraftSpeech] = useState("");
  const [dialogues, setDialogues] = useState<CharacterDialogueSummaryRecord[]>([]);
  const [activeDialogueId, setActiveDialogueId] = useState<string | null>(null);
  const [activeDialogue, setActiveDialogue] = useState<CharacterDialogueRecord | null>(null);
  const [debugRecordsByDialogue, setDebugRecordsByDialogue] = useState<
    Record<string, CharacterRoleplayDebugRecord[]>
  >({});
  const [loadingDialogues, setLoadingDialogues] = useState(false);
  const [creatingDialogue, setCreatingDialogue] = useState(false);
  const [deletingDialogueId, setDeletingDialogueId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const detectedReferences = useMemo(
    () => resolveDialogueReferences(dialogueDraft, entityOptions),
    [dialogueDraft, entityOptions]
  );
  const activeDebugRecords = activeDialogueId ? debugRecordsByDialogue[activeDialogueId] ?? [] : [];
  const entityDatalistId = `character-roleplay-entities-${character.id}`;
  const dialogueListOptions: CharacterDialogueListOptions = useMemo(() => {
    const query = dialogueSearch.trim();

    return {
      limit: query.length > 0 ? SEARCH_DIALOGUE_LIMIT : RECENT_DIALOGUE_LIMIT,
      query: query.length > 0 ? query : undefined
    };
  }, [dialogueSearch]);

  async function loadDialogues(
    options: CharacterDialogueListOptions,
    preferredDialogueId?: string | null,
    preferredDialogue?: CharacterDialogueRecord | null
  ) {
    setLoadingDialogues(true);

    try {
      const listedDialogues = await api.listCharacterDialogues(worldId, character.id, options);
      const nextDialogues = Array.isArray(listedDialogues) ? listedDialogues : [];
      const nextActiveId = preferredDialogueId ?? nextDialogues[0]?.id ?? null;

      setDialogues(nextDialogues);
      setActiveDialogueId(nextActiveId);

      if (!nextActiveId) {
        setActiveDialogue(null);
        return;
      }

      if (preferredDialogue && preferredDialogue.id === nextActiveId) {
        setActiveDialogue(preferredDialogue);
        return;
      }

      const dialogue = await api.getCharacterDialogue(worldId, character.id, nextActiveId);
      setActiveDialogue(dialogue);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "加载记忆失败。");
      setDialogues([]);
      setActiveDialogueId(null);
      setActiveDialogue(null);
    } finally {
      setLoadingDialogues(false);
    }
  }

  useEffect(() => {
    setDialogueDraft(EMPTY_DIALOGUE_DRAFT);
    setDialogueSearch("");
    setLibraryOpen(false);
    setDraftAction("");
    setDraftSpeech("");
    setDialogues([]);
    setActiveDialogueId(null);
    setActiveDialogue(null);
    setDebugRecordsByDialogue({});
    setError("");

    void loadDialogues({ limit: RECENT_DIALOGUE_LIMIT });
  }, [api, character.id, worldId]);

  useEffect(() => {
    setDraftAction("");
    setDraftSpeech("");
    setError("");
  }, [activeDialogueId]);

  useEffect(() => {
    if (!libraryOpen) {
      return;
    }

    void loadDialogues(dialogueListOptions, activeDialogueId, activeDialogue);
  }, [libraryOpen, dialogueListOptions, activeDialogueId, activeDialogue]);

  async function handleSelectDialogue(dialogueId: string) {
    if (dialogueId === activeDialogueId && activeDialogue) {
      setLibraryOpen(false);
      return;
    }

    setActiveDialogueId(dialogueId);
    setLoadingDialogues(true);
    setError("");

    try {
      const dialogue = await api.getCharacterDialogue(worldId, character.id, dialogueId);
      setActiveDialogue(dialogue);
      setLibraryOpen(false);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "加载记忆失败。");
    } finally {
      setLoadingDialogues(false);
    }
  }

  async function handleCreateDialogue() {
    if (creatingDialogue) {
      return;
    }

    setCreatingDialogue(true);
    setError("");

    try {
      const metadata = {
        title: dialogueDraft.title.trim(),
        scene: dialogueDraft.scene.trim(),
        time_label: dialogueDraft.time_label.trim(),
        participants: dialogueDraft.participants.trim(),
        story_direction: dialogueDraft.story_direction.trim(),
        auto_turn_limit: parseDialogueAutoTurnLimit(dialogueDraft.auto_turn_limit),
        references: detectedReferences.all
      };
      const dialogue = await api.createCharacterDialogue(worldId, character.id, {
        metadata
      });

      setDialogueDraft(EMPTY_DIALOGUE_DRAFT);
      setDialogueSearch("");
      setLibraryOpen(false);
      await loadDialogues({ limit: RECENT_DIALOGUE_LIMIT }, dialogue.id, dialogue);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "铭刻记忆失败。");
    } finally {
      setCreatingDialogue(false);
    }
  }

  async function handleDeleteDialogue(dialogueId: string) {
    const confirmed =
      typeof window === "undefined" ? true : window.confirm("Delete this dialogue memory?");

    if (!confirmed) {
      return;
    }

    setDeletingDialogueId(dialogueId);
    setError("");

    try {
      await api.deleteCharacterDialogue(worldId, character.id, dialogueId);

      setDebugRecordsByDialogue((current) => {
        const next = { ...current };
        delete next[dialogueId];
        return next;
      });

      const remainingDialogues = dialogues.filter((dialogue) => dialogue.id !== dialogueId);
      setDialogues(remainingDialogues);

      if (activeDialogueId === dialogueId) {
        const nextActiveId = remainingDialogues[0]?.id ?? null;
        setActiveDialogueId(nextActiveId);

        if (!nextActiveId) {
          setActiveDialogue(null);
        } else {
          const dialogue = await api.getCharacterDialogue(worldId, character.id, nextActiveId);
          setActiveDialogue(dialogue);
        }
      }
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "删除记忆失败。");
    } finally {
      setDeletingDialogueId(null);
    }
  }

  async function handleSend() {
    const action = draftAction.trim();
    const speech = draftSpeech.trim();

    if (!activeDialogue || pending || (action.length === 0 && speech.length === 0)) {
      return;
    }

    setPending(true);
    setError("");

    try {
      const result = await api.roleplayWithCharacter(worldId, character.id, {
        action,
        speech,
        session_id: activeDialogue.id,
        character_snapshot: character
      });
      const updatedAt =
        result.messages[result.messages.length - 1]?.created_at ?? activeDialogue.updated_at;
      const nextDialogue: CharacterDialogueRecord = {
        ...activeDialogue,
        updated_at: updatedAt,
        messages: [...activeDialogue.messages, ...result.messages],
        reactive_state: result.reactive_state ?? activeDialogue.reactive_state
      };

      setActiveDialogue(nextDialogue);
      setDebugRecordsByDialogue((current) => ({
        ...current,
        [activeDialogue.id]: [result.debug, ...(current[activeDialogue.id] ?? [])]
      }));
      setDraftAction("");
      setDraftSpeech("");

      await loadDialogues({ limit: RECENT_DIALOGUE_LIMIT }, activeDialogue.id, nextDialogue);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "发送回合失败。");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="wb-card character-roleplay-panel">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">记忆回廊</p>
          <h2>角色记忆档案</h2>
          <p className="wb-lead">
            记忆库以隐式优先、近期优先的方式存储，当前场景始终保持聚焦，即使档案日渐庞大。
          </p>
        </div>
        <button
          type="button"
          className="wb-button wb-button--ghost"
          data-testid="roleplay-library-toggle"
          onClick={() => setLibraryOpen((current) => !current)}
        >
          {libraryOpen ? "关闭" : "打开记忆库"}
        </button>
      </div>

      <datalist id={entityDatalistId}>
        {entityOptions.map((entity) => (
          <option key={entity.id} value={`@${entity.name}`} />
        ))}
      </datalist>

      {libraryOpen ? (
        <div className="character-roleplay-library-backdrop" onClick={() => setLibraryOpen(false)}>
          <aside
            className="character-roleplay-library-drawer"
            data-testid="roleplay-library-drawer"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="character-roleplay-panel__subheading">
              <h3>记忆库</h3>
              <p className="wb-hint">
                仅加载近期或搜索到的记忆片段，确保档案在膨胀时依然响应迅速。
              </p>
            </div>

            <label className="wb-field" htmlFor="roleplay-dialogue-search-input">
              <span>Search</span>
              <input
                id="roleplay-dialogue-search-input"
                data-testid="roleplay-dialogue-search-input"
                value={dialogueSearch}
                onChange={(event) => setDialogueSearch(event.target.value)}
                placeholder="Search title, scene, participants, preview"
              />
            </label>

            <section className="character-roleplay-panel__create-card">
              <div className="character-roleplay-panel__subheading">
                <h3>铭刻新记忆</h3>
                <p className="wb-hint">使用 @名称 引用卡片或角色。</p>
              </div>

              <label className="wb-field" htmlFor="roleplay-dialogue-title-input">
                <span>标题</span>
                <input
                  id="roleplay-dialogue-title-input"
                  data-testid="roleplay-dialogue-title-input"
                  list={entityDatalistId}
                  value={dialogueDraft.title}
                  onChange={(event) =>
                    setDialogueDraft((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="神殿之夜"
                />
              </label>
              <ReferenceList
                references={detectedReferences.byField.title}
                entityOptions={entityOptions}
              />

              <label className="wb-field" htmlFor="roleplay-dialogue-scene-input">
                <span>场景</span>
                <textarea
                  id="roleplay-dialogue-scene-input"
                  data-testid="roleplay-dialogue-scene-input"
                  rows={3}
                  value={dialogueDraft.scene}
                  onChange={(event) =>
                    setDialogueDraft((current) => ({ ...current, scene: event.target.value }))
                  }
                  placeholder="银色账簿旁的神殿密室。"
                />
              </label>
              <ReferenceList
                references={detectedReferences.byField.scene}
                entityOptions={entityOptions}
              />

              <label className="wb-field" htmlFor="roleplay-dialogue-time-input">
                <span>时间</span>
                <input
                  id="roleplay-dialogue-time-input"
                  data-testid="roleplay-dialogue-time-input"
                  list={entityDatalistId}
                  value={dialogueDraft.time_label}
                  onChange={(event) =>
                    setDialogueDraft((current) => ({
                      ...current,
                      time_label: event.target.value
                    }))
                  }
                  placeholder="潮转前的午夜"
                />
              </label>
              <ReferenceList
                references={detectedReferences.byField.time_label}
                entityOptions={entityOptions}
              />

              <label className="wb-field" htmlFor="roleplay-dialogue-participants-input">
                <span>参与者</span>
                <textarea
                  id="roleplay-dialogue-participants-input"
                  data-testid="roleplay-dialogue-participants-input"
                  rows={2}
                  value={dialogueDraft.participants}
                  onChange={(event) =>
                    setDialogueDraft((current) => ({
                      ...current,
                      participants: event.target.value
                    }))
                  }
                  placeholder="@船长塞拉, 林"
                />
              </label>
              <ReferenceList
                references={detectedReferences.byField.participants}
                entityOptions={entityOptions}
              />

              <label className="wb-field" htmlFor="roleplay-dialogue-direction-input">
                <span>故事方向</span>
                <textarea
                  id="roleplay-dialogue-direction-input"
                  data-testid="roleplay-dialogue-direction-input"
                  rows={3}
                  value={dialogueDraft.story_direction}
                  onChange={(event) =>
                    setDialogueDraft((current) => ({
                      ...current,
                      story_direction: event.target.value
                    }))
                  }
                  placeholder="调查龙之谜，寻找通往山脉的路线，走向归属。"
                />
              </label>

              <label className="wb-field" htmlFor="roleplay-dialogue-auto-turn-limit-input">
                <span>自动推进回合</span>
                <input
                  id="roleplay-dialogue-auto-turn-limit-input"
                  data-testid="roleplay-dialogue-auto-turn-limit-input"
                  type="number"
                  min={1}
                  max={100}
                  value={dialogueDraft.auto_turn_limit}
                  onChange={(event) =>
                    setDialogueDraft((current) => ({
                      ...current,
                      auto_turn_limit: event.target.value
                    }))
                  }
                  placeholder="8"
                />
              </label>
              <p className="wb-hint">
                这只是自动推进的预算，不强制故事在这么多回合内结束。
              </p>

              <button
                type="button"
                className="wb-button"
                data-testid="roleplay-dialogue-create-submit"
                onClick={() => void handleCreateDialogue()}
                disabled={creatingDialogue}
              >
                {creatingDialogue ? "铭刻中..." : "铭刻记忆"}
              </button>
            </section>

            <section className="character-roleplay-panel__dialogue-list">
              <div className="character-roleplay-panel__subheading">
                <h3>{dialogueSearch.trim().length > 0 ? "搜索结果" : "近期记忆"}</h3>
                <p className="wb-hint">
                  {dialogueSearch.trim().length > 0
                    ? `最多显示 ${SEARCH_DIALOGUE_LIMIT} 条匹配。`
                    : `显示最近的 ${RECENT_DIALOGUE_LIMIT} 条记忆。`}
                </p>
              </div>

              <div data-testid="roleplay-dialogue-list">
                {loadingDialogues && dialogues.length === 0 ? (
                  <p className="wb-empty">加载中...</p>
                ) : dialogues.length === 0 ? (
                  <p className="wb-empty">
                    {dialogueSearch.trim().length > 0
                      ? "未找到匹配的记忆。"
                      : "尚无记忆片段。铭刻一段以开始存储。"}
                  </p>
                ) : (
                  dialogues.map((dialogue) => {
                    const isActive = dialogue.id === activeDialogueId;

                    return (
                      <div
                        key={dialogue.id}
                        className={`character-roleplay-dialogue ${isActive ? "character-roleplay-dialogue--active" : ""}`}
                        data-testid={`roleplay-dialogue-item-${dialogue.id}`}
                      >
                        <button
                          type="button"
                          className="character-roleplay-dialogue__select"
                          onClick={() => void handleSelectDialogue(dialogue.id)}
                        >
                          <strong>{getDialogueTitle(dialogue)}</strong>
                          <p>{dialogue.last_preview || dialogue.scene || "尚无回合。"}</p>
                          <div className="character-roleplay-dialogue__meta">
                            <span className="wb-tag">{dialogue.message_count} 回合</span>
                            <span className="wb-tag">{formatTimestamp(dialogue.updated_at)}</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="wb-button wb-button--ghost"
                          data-testid={`roleplay-dialogue-delete-${dialogue.id}`}
                          onClick={() => void handleDeleteDialogue(dialogue.id)}
                          disabled={deletingDialogueId === dialogue.id}
                        >
                          {deletingDialogueId === dialogue.id ? "删除中..." : "删除"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </aside>
        </div>
      ) : null}

      <div className="character-roleplay-panel__layout character-roleplay-panel__layout--compact">
        <div className="character-roleplay-panel__column">
          {!activeDialogue ? (
            <div className="character-roleplay-panel__empty-state" data-testid="roleplay-empty-state">
              <h3>无活跃记忆</h3>
              <p>
                打开记忆库以创建或继续一段记忆时间线，然后通过情境与言语继续推进。
              </p>
            </div>
          ) : (
            <>
              <section className="character-roleplay-panel__detail-card">
                <div className="character-roleplay-panel__subheading">
                  <h3>{getDialogueTitle(activeDialogue)}</h3>
                  <p className="wb-hint">记忆编号: {activeDialogue.id.slice(0, 8)}</p>
                </div>

                <div className="character-roleplay-panel__meta">
                  <span className="wb-tag">{activeDialogue.messages.length} 铭刻回合</span>
                  <span className="wb-tag">{formatTimestamp(activeDialogue.updated_at)}</span>
                  <button
                    type="button"
                    className="wb-button wb-button--ghost"
                    onClick={() => setLibraryOpen(true)}
                  >
                    切换记忆
                  </button>
                </div>

                <div className="character-roleplay-panel__meta">
                  {activeDialogue.metadata.scene ? (
                    <span className="wb-tag">场景: {activeDialogue.metadata.scene}</span>
                  ) : null}
                  {activeDialogue.metadata.time_label ? (
                    <span className="wb-tag">时间: {activeDialogue.metadata.time_label}</span>
                  ) : null}
                  {activeDialogue.metadata.participants ? (
                    <span className="wb-tag">
                      参与者: {activeDialogue.metadata.participants}
                    </span>
                  ) : null}
                  {activeDialogue.metadata.story_direction ? (
                    <span className="wb-tag">
                      方向: {activeDialogue.metadata.story_direction}
                    </span>
                  ) : null}
                  <span className="wb-tag">
                    Auto budget: {activeDialogue.metadata.auto_turn_limit}
                  </span>
                </div>

                {activeDialogue.metadata.references.length > 0 ? (
                  <div className="character-roleplay-panel__meta">
                    {activeDialogue.metadata.references.map((reference) => (
                      <span
                        className="wb-tag"
                        key={`${reference.field}-${reference.entity_id}-${reference.name}`}
                      >
                        @{reference.name} · {reference.field}
                      </span>
                    ))}
                  </div>
                ) : null}

                {activeDialogue.reactive_state ? (
                  <div className="character-roleplay-panel__meta">
                    <span className="wb-tag">
                      反应回合: {activeDialogue.reactive_state.turn_count}
                    </span>
                    <span className="wb-tag">
                      状态: {activeDialogue.reactive_state.story_status}
                    </span>
                    <span className="wb-tag">
                      结局: {activeDialogue.reactive_state.last_outcome_gate}
                    </span>
                    <span className="wb-tag">
                      自动剩余:{" "}
                      {activeDialogue.reactive_state.auto_turn_budget.remaining_turns}/
                      {activeDialogue.reactive_state.auto_turn_budget.max_turns}
                    </span>
                    <span className="wb-tag">
                      遗留: {activeDialogue.reactive_state.carryovers.length}
                    </span>
                    {activeDialogue.reactive_state.scene_theses[0] ? (
                      <span className="wb-tag">
                        命题: {activeDialogue.reactive_state.scene_theses[0]}
                      </span>
                    ) : null}
                    {activeDialogue.reactive_state.termination.should_stop ? (
                      <span className="wb-tag">
                        终止: {activeDialogue.reactive_state.termination.kind}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </section>

              <div
                className="character-roleplay-panel__transcript"
                data-testid="character-roleplay-transcript"
              >
                {activeDialogue.messages.length === 0 ? (
                  <p className="wb-empty">
                    记忆片段已就绪。添加情境、言语，或两者兼施以开始这段序列。
                  </p>
                ) : (
                  activeDialogue.messages.map((message) => (
                    <article
                      key={message.id}
                      className={`character-roleplay-message character-roleplay-message--${message.role}`}
                    >
                      <strong>{message.role === "assistant" ? character.name : "你"}</strong>
                      {message.action ? (
                        <p className="character-roleplay-message__action">{message.action}</p>
                      ) : null}
                      {message.speech ? (
                        <p className="character-roleplay-message__speech">{message.speech}</p>
                      ) : null}
                    </article>
                  ))
                )}
              </div>

              <div className="character-roleplay-panel__composer">
                <label className="wb-field" htmlFor="character-roleplay-action-input">
                  <span>情境</span>
                  <textarea
                    id="character-roleplay-action-input"
                    data-testid="character-roleplay-action-input"
                    rows={3}
                    value={draftAction}
                    onChange={(event) => setDraftAction(event.target.value)}
                    placeholder="轻轻关上门，走向账簿桌。"
                  />
                </label>

                <label className="wb-field" htmlFor="character-roleplay-speech-input">
                  <span>言语</span>
                  <textarea
                    id="character-roleplay-speech-input"
                    data-testid="character-roleplay-speech-input"
                    rows={4}
                    value={draftSpeech}
                    onChange={(event) => setDraftSpeech(event.target.value)}
                    placeholder="你还记得我们把它藏在哪里了吗？"
                  />
                </label>
              </div>

              <div className="button-row">
                <button
                  type="button"
                  className="wb-button"
                  data-testid="character-roleplay-send"
                  onClick={() => void handleSend()}
                  disabled={
                    pending ||
                    !activeDialogue ||
                    (draftAction.trim().length === 0 && draftSpeech.trim().length === 0)
                  }
                >
                  {pending ? "铭刻中..." : "铭刻"}
                </button>
                {error ? <p className="inline-status">{error}</p> : null}
              </div>
            </>
          )}
        </div>

        <div className="character-roleplay-panel__column">
          <div className="character-roleplay-panel__debug-header">
            <h3>记忆碎片</h3>
            <p className="wb-hint">
              最新回合展示记忆检索、共鸣命中与注入的意识上下文。
            </p>
          </div>

          <div className="character-roleplay-panel__debug-list" data-testid="character-roleplay-debug">
            {activeDialogueId && activeDebugRecords.length === 0 ? (
              <p className="wb-empty">
                铭刻记忆后，调试轨迹将在此显现。
              </p>
            ) : !activeDialogueId ? (
              <p className="wb-empty">创建或打开一段记忆以查看调试轨迹。</p>
            ) : (
              activeDebugRecords.map((record, index) => (
                <article className="character-roleplay-debug-card" key={`${record.model}-${index}`}>
                  <div className="character-roleplay-debug-card__meta">
                    <span className="wb-tag">{record.provider}</span>
                    <span className="wb-tag">{record.model}</span>
                  </div>

                  <div className="character-roleplay-debug-card__section">
                    <strong>检索请求</strong>
                    <p>{record.memory_query.text}</p>
                    <p className="wb-hint">Tags: {record.memory_query.tags.join(", ") || "none"}</p>
                  </div>

                  <div className="character-roleplay-debug-card__section">
                    <strong>认知滤镜</strong>
                    <p className="wb-hint">
                      active groups: {record.tool_policy.active_groups.join(", ") || "none"}
                    </p>
                    <p className="wb-hint">
                      focus tags: {record.tool_policy.focus_tags.join(", ") || "none"}
                    </p>
                    {record.tool_policy.decisions.length === 0 ? (
                      <p className="wb-empty">无认知滤镜决策</p>
                    ) : (
                      record.tool_policy.decisions.map((decision, decisionIndex) => (
                        <div
                          className="character-roleplay-context"
                          key={`${decision.tool_name}-policy-${decisionIndex}`}
                        >
                          <strong>{decision.tool_name}</strong>
                          <p className="wb-hint">
                            {decision.allowed ? "允许" : "阻断"} | 组: {decision.group} |
                            优先级: {decision.priority}
                          </p>
                          <p>{decision.reasons.join(" ") || "未提供策略原因。"}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="character-roleplay-debug-card__section">
                    <strong>决断记录</strong>
                    {record.judgment_calls.length === 0 ? (
                      <p className="wb-empty">无决断调用</p>
                    ) : (
                      record.judgment_calls.map((call, callIndex) => (
                        <div className="character-roleplay-context" key={`${call.tool_name}-${callIndex}`}>
                          <strong>{call.tool_name}</strong>
                          <p className="wb-hint">status: {call.status}</p>
                          <p>{call.reason || "未提供原因。"}</p>
                          <p className="wb-hint">
                            标签: {call.inputs.tags.join(", ") || "无"} | 实体:{" "}
                            {call.inputs.entity_ids.join(", ") || "无"}
                          </p>
                          {call.outputs.length === 0 ? (
                            <p className="wb-empty">无输出</p>
                          ) : (
                            call.outputs.map((output, outputIndex) => (
                              <div
                                className="character-roleplay-context"
                                key={`${output.label}-${outputIndex}`}
                              >
                                <strong>{output.label}</strong>
                                {output.outcome ? (
                                  <p className="wb-hint">
                                    结果: {output.outcome}
                                    {typeof output.aggregate_score === "number"
                                      ? ` | aggregate: ${output.aggregate_score.toFixed(2)}`
                                      : ""}
                                  </p>
                                ) : null}
                                {Object.keys(output.aspect_scores ?? {}).length > 0 ? (
                                  <p className="wb-hint">
                                    维度:{" "}
                                    {Object.entries(output.aspect_scores ?? {})
                                      .map(([key, value]) => `${key} ${value.toFixed(2)}`)
                                      .join(" | ")}
                                  </p>
                                ) : null}
                                <p>{output.text}</p>
                              </div>
                            ))
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {record.reactive_trace ? (
                    <div className="character-roleplay-debug-card__section">
                      <strong>反应轨迹</strong>

                      <div className="character-roleplay-context">
                        <strong>图谱概要</strong>
                        <p className="wb-hint">
                          atoms: {record.reactive_trace.graph_summary.atom_count} | edges:{" "}
                          {record.reactive_trace.graph_summary.edge_count}
                        </p>
                        <p className="wb-hint">
                          scopes:{" "}
                          {formatKeyValueMap(record.reactive_trace.graph_summary.atoms_by_scope)}
                        </p>
                        <p className="wb-hint">
                          kinds:{" "}
                          {formatKeyValueMap(record.reactive_trace.graph_summary.atoms_by_kind)}
                        </p>
                      </div>

                      <div className="character-roleplay-context">
                        <strong>场景状态</strong>
                        <p className="wb-hint">
                          turn: {record.reactive_trace.scene_state.turn_index} | danger{" "}
                          {record.reactive_trace.scene_state.pressure.danger.toFixed(2)} | urgency{" "}
                          {record.reactive_trace.scene_state.pressure.urgency.toFixed(2)} |
                          hostility {record.reactive_trace.scene_state.pressure.hostility.toFixed(2)}
                          {" | "}uncertainty{" "}
                          {record.reactive_trace.scene_state.pressure.uncertainty.toFixed(2)}
                        </p>
                        <p className="wb-hint">
                          locations:{" "}
                          {record.reactive_trace.scene_state.location_atom_ids.join(", ") || "none"}
                        </p>
                        <p className="wb-hint">
                          participants:{" "}
                          {record.reactive_trace.scene_state.participant_ids.join(", ") || "none"}
                        </p>
                        <p className="wb-hint">
                          goals:{" "}
                          {record.reactive_trace.scene_state.active_goal_ids.join(", ") || "none"}
                        </p>
                        <p className="wb-hint">
                          tensions:{" "}
                          {record.reactive_trace.scene_state.active_tension_ids.join(", ") || "none"}
                        </p>
                      </div>

                      {record.reactive_trace.session_state_before ||
                      record.reactive_trace.session_state_after ? (
                        <div className="character-roleplay-context">
                          <strong>会话状态</strong>
                          {record.reactive_trace.session_state_before ? (
                            <p className="wb-hint">
                              before: turns{" "}
                              {record.reactive_trace.session_state_before.turn_count} | outcome{" "}
                              {record.reactive_trace.session_state_before.last_outcome_gate} |
                              status{" "}
                              {record.reactive_trace.session_state_before.story_status} |
                              carryovers{" "}
                              {record.reactive_trace.session_state_before.carryovers.length}
                            </p>
                          ) : (
                            <p className="wb-hint">before: empty</p>
                          )}
                          {record.reactive_trace.session_state_after ? (
                            <>
                              <p className="wb-hint">
                                after: turns{" "}
                                {record.reactive_trace.session_state_after.turn_count} | outcome{" "}
                                {record.reactive_trace.session_state_after.last_outcome_gate} |
                                status{" "}
                                {record.reactive_trace.session_state_after.story_status} |
                                carryovers{" "}
                                {record.reactive_trace.session_state_after.carryovers.length}
                              </p>
                              <p className="wb-hint">
                                自动推进预算:{" "}
                                {
                                  record.reactive_trace.session_state_after.auto_turn_budget
                                    .remaining_turns
                                }
                                /
                                {
                                  record.reactive_trace.session_state_after.auto_turn_budget
                                    .max_turns
                                }
                                {record.reactive_trace.session_state_after.auto_turn_budget.exhausted
                                  ? " | 已耗尽"
                                  : ""}
                              </p>
                              <p className="wb-hint">
                                终止:{" "}
                                {record.reactive_trace.session_state_after.termination.kind}
                                {record.reactive_trace.session_state_after.termination.reason
                                  ? ` | ${record.reactive_trace.session_state_after.termination.reason}`
                                  : ""}
                              </p>
                              <p className="wb-hint">
                                命题:{" "}
                                {record.reactive_trace.session_state_after.scene_theses[0] || "无"}
                              </p>
                              <p className="wb-hint">
                                遗留:{" "}
                                {formatCarryoverList(
                                  record.reactive_trace.session_state_after.carryovers
                                )}
                              </p>
                            </>
                          ) : null}
                        </div>
                      ) : null}

                      {record.reactive_trace.character_state ? (
                        <div className="character-roleplay-context">
                          <strong>角色状态</strong>
                          <p className="wb-hint">
                            curiosity {record.reactive_trace.character_state.curiosity.toFixed(2)} |
                            aggression {record.reactive_trace.character_state.aggression.toFixed(2)} |
                            greed {record.reactive_trace.character_state.greed.toFixed(2)} | caution{" "}
                            {record.reactive_trace.character_state.caution.toFixed(2)}
                          </p>
                          <p className="wb-hint">
                            beliefs:{" "}
                            {record.reactive_trace.character_state.belief_atom_ids.join(", ") ||
                              "none"}
                          </p>
                          <p className="wb-hint">
                            fears:{" "}
                            {record.reactive_trace.character_state.active_fear_ids.join(", ") ||
                              "none"}
                          </p>
                        </div>
                      ) : null}

                      <details className="character-roleplay-debug-card__details" open>
                        <summary>检索分桶</summary>
                        <ReactiveHitList
                          label="Seed"
                          hits={record.reactive_trace.retrieval.seed_hits}
                        />
                        <ReactiveHitList
                          label="Objective"
                          hits={record.reactive_trace.retrieval.objective_hits}
                        />
                        <ReactiveHitList
                          label="Subjective"
                          hits={record.reactive_trace.retrieval.subjective_hits}
                        />
                        <ReactiveHitList
                          label="Scene"
                          hits={record.reactive_trace.retrieval.scene_hits}
                        />
                        <ReactiveHitList
                          label="Affordance"
                          hits={record.reactive_trace.retrieval.affordance_hits}
                        />
                      </details>

                      <details className="character-roleplay-debug-card__details" open>
                        <summary>Association Chains</summary>
                        {record.reactive_trace.chains.active_chains.length === 0 ? (
                          <p className="wb-empty">No active chains</p>
                        ) : (
                          record.reactive_trace.chains.active_chains.map((chain) => (
                            <div className="character-roleplay-context" key={chain.id}>
                              <strong>
                                {chain.mode} | score {chain.cumulative_score.toFixed(2)}
                                {record.reactive_trace?.chains.selected_chain_ids.includes(chain.id)
                                  ? " | selected"
                                  : ""}
                              </strong>
                              <p>{chain.nodes.map((node) => node.title).join(" -> ")}</p>
                              <p className="wb-hint">
                                {chain.nodes
                                  .map(
                                    (node) =>
                                      `${node.source}:${node.local_score.toFixed(2)}:${node.title}`
                                  )
                                  .join(" | ")}
                              </p>
                            </div>
                          ))
                        )}
                      </details>

                      <div className="character-roleplay-context">
                        <strong>审计</strong>
                        <p className="wb-hint">
                          outcome: {record.reactive_trace.audit.outcome_gate}
                        </p>
                        <p className="wb-hint">
                          vector:{" "}
                          {formatKeyValueMap(record.reactive_trace.audit.judgment_vector)}
                        </p>
                        <p>
                          hard:{" "}
                          {record.reactive_trace.audit.hard_constraints.join(" | ") || "none"}
                        </p>
                        <p>
                          soft:{" "}
                          {record.reactive_trace.audit.soft_pressures.join(" | ") || "none"}
                        </p>
                        <p>
                          consequences:{" "}
                          {record.reactive_trace.audit.consequence_preview.join(" | ") || "none"}
                        </p>
                      </div>

                      <div className="character-roleplay-context">
                        <strong>导演</strong>
                        <p>{record.reactive_trace.director.scene_thesis}</p>
                        <p className="wb-hint">
                          status: {record.reactive_trace.director.story_status} | auto-continue{" "}
                          {record.reactive_trace.director.should_auto_continue ? "yes" : "no"}
                        </p>
                        <p className="wb-hint">
                          active forces:{" "}
                          {record.reactive_trace.director.active_forces.join(" | ") || "none"}
                        </p>
                        <p className="wb-hint">
                          latent hooks:{" "}
                          {record.reactive_trace.director.latent_hooks.join(" | ") || "none"}
                        </p>
                        <p className="wb-hint">
                          termination signals:{" "}
                          {record.reactive_trace.director.termination_signals.join(" | ") || "none"}
                        </p>
                        {record.reactive_trace.director.candidate_beats.map((beat) => (
                          <div className="character-roleplay-context" key={beat.id}>
                            <strong>
                              {beat.type}
                              {beat.id === record.reactive_trace?.director.chosen_beat_id
                                ? " | chosen"
                                : ""}
                              {beat.terminal ? " | terminal" : ""}
                            </strong>
                            <p>{beat.summary}</p>
                            <p className="wb-hint">
                              grounded {beat.groundedness.toFixed(2)} | novelty{" "}
                              {beat.novelty.toFixed(2)} | tension{" "}
                              {beat.tension_delta.toFixed(2)}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="character-roleplay-context">
                        <strong>动量</strong>
                        <p>{record.reactive_trace.momentum.chosen_reason || "No chosen reason."}</p>
                        {record.reactive_trace.momentum.candidates.map((candidate) => (
                          <div className="character-roleplay-context" key={candidate.id}>
                            <strong>
                              {candidate.type}
                              {candidate.id ===
                              record.reactive_trace?.momentum.chosen_candidate_id
                                ? " | chosen"
                                : ""}
                            </strong>
                            <p>{candidate.summary}</p>
                            <p className="wb-hint">
                              push {candidate.narrative_push.toFixed(2)} | plausible{" "}
                              {candidate.plausibility.toFixed(2)} | risk{" "}
                              {candidate.risk.toFixed(2)}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="character-roleplay-debug-card__section">
                    <strong>记忆共鸣</strong>
                    {record.memory_hits.length === 0 ? (
                      <p className="wb-empty">无命中</p>
                    ) : (
                      record.memory_hits.map((hit) => (
                        <div className="character-roleplay-hit" key={hit.memory.id}>
                          <div className="character-roleplay-hit__header">
                            <strong>
                              {hit.memory.title} | {hit.memory.kind}
                            </strong>
                            <span className="wb-tag">score {Math.round(hit.score)}</span>
                          </div>
                          <p>{hit.memory.text}</p>
                          <p className="wb-hint">
                            reasons: {hit.reasons.join(", ") || "none"} | source: {hit.memory.source}
                          </p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="character-roleplay-debug-card__section">
                    <strong>情境片段</strong>
                    {record.context_blocks.length === 0 ? (
                      <p className="wb-empty">无情境片段</p>
                    ) : (
                      record.context_blocks.map((block, blockIndex) => (
                        <div className="character-roleplay-context" key={`${block.label}-${blockIndex}`}>
                          <strong>{block.label}</strong>
                          <p>{block.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  {record.recall_trace ? (
                    <details className="character-roleplay-debug-card__details">
                      <summary>回忆轨迹</summary>
                      <p className="wb-hint">
                        阶段: {record.recall_trace.plan.stages.join(" -> ")}
                      </p>
                      <p className="wb-hint">
                        世界观: {record.recall_trace.signal.worldview} | 模糊度:{" "}
                        {record.recall_trace.signal.ambiguity.toFixed(2)}
                      </p>
                      {record.recall_trace.stages.map((stage) => (
                        <div className="character-roleplay-debug-card__section" key={stage.stage}>
                          <strong>{stage.stage}</strong>
                          <p>{stage.hits.length} hits</p>
                        </div>
                      ))}
                    </details>
                  ) : null}

                  <details className="character-roleplay-debug-card__details">
                    <summary>意识底层</summary>
                    <pre>{record.system_prompt}</pre>
                  </details>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function ReactiveHitList({
  label,
  hits
}: {
  label: string;
  hits: Array<{
    atom_id: string;
    title: string;
    scope: string;
    kind: string;
    score: number;
    reasons: string[];
  }>;
}) {
  return (
    <div className="character-roleplay-context">
      <strong>{label}</strong>
      {hits.length === 0 ? (
        <p className="wb-empty">No hits</p>
      ) : (
        hits.map((hit) => (
          <div className="character-roleplay-context" key={`${label}-${hit.atom_id}`}>
            <strong>
              {hit.title} | {hit.scope}/{hit.kind}
            </strong>
            <p className="wb-hint">
              score {hit.score.toFixed(2)} | reasons: {hit.reasons.join(", ") || "none"}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

function ReferenceList({
  references,
  entityOptions
}: {
  references: CharacterDialogueMetadataRecord["references"];
  entityOptions: EntityIndexEntryRecord[];
}) {
  if (references.length === 0) {
    return null;
  }

  return (
    <div className="character-roleplay-panel__meta">
      {references.map((reference) => {
        const entity =
          entityOptions.find((entry) => entry.id === reference.entity_id) ?? null;

        return (
          <span
            className="wb-tag wb-tag--entity"
            key={`${reference.field}-${reference.entity_id}-${reference.name}`}
          >
            <EntityAvatar
              name={reference.name}
              imageUrl={entity?.image_url}
              size="sm"
            />
            <span>@{reference.name}</span>
          </span>
        );
      })}
    </div>
  );
}

function resolveDialogueReferences(
  draft: DialogueDraft,
  entityOptions: EntityIndexEntryRecord[]
): {
  byField: Record<DialogueField, CharacterDialogueMetadataRecord["references"]>;
  all: CharacterDialogueMetadataRecord["references"];
} {
  const byField: Record<DialogueField, CharacterDialogueMetadataRecord["references"]> = {
    title: collectFieldReferences(draft.title, "title", entityOptions),
    scene: collectFieldReferences(draft.scene, "scene", entityOptions),
    time_label: collectFieldReferences(draft.time_label, "time_label", entityOptions),
    participants: collectFieldReferences(draft.participants, "participants", entityOptions)
  };

  return {
    byField,
    all: [...byField.title, ...byField.scene, ...byField.time_label, ...byField.participants]
  };
}

function collectFieldReferences(
  value: string,
  field: DialogueField,
  entityOptions: EntityIndexEntryRecord[]
): CharacterDialogueMetadataRecord["references"] {
  const sortedEntities = [...entityOptions].sort(
    (left, right) => right.name.length - left.name.length
  );
  const references: CharacterDialogueMetadataRecord["references"] = [];

  for (const entity of sortedEntities) {
    const matcher = new RegExp(
      `(^|\\s)@${escapeRegExp(entity.name)}(?=$|\\s|[,.!?;:，。！？；：])`,
      "i"
    );

    if (!matcher.test(value)) {
      continue;
    }

    references.push({
      entity_id: entity.id,
      kind: entity.kind,
      name: entity.name,
      field
    });
  }

  return references;
}

function getDialogueTitle(
  dialogue: Pick<CharacterDialogueSummaryRecord, "title"> | Pick<CharacterDialogueRecord, "metadata">
): string {
  if ("title" in dialogue) {
    return dialogue.title.trim() || "未命名记忆";
  }

  return dialogue.metadata.title.trim() || "Untitled Dialogue";
}

function formatTimestamp(value: string): string {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

function formatKeyValueMap(values: Record<string, number>): string {
  const entries = Object.entries(values);

  if (entries.length === 0) {
    return "none";
  }

  return entries.map(([key, value]) => `${key} ${value.toFixed(2)}`).join(" | ");
}

function formatCarryoverList(
  carryovers: NonNullable<CharacterDialogueRecord["reactive_state"]>["carryovers"]
): string {
  if (carryovers.length === 0) {
    return "none";
  }

  return carryovers
    .slice(0, 6)
    .map((carryover) => `${carryover.kind}: ${carryover.summary}`)
    .join(" | ");
}

function parseDialogueAutoTurnLimit(value: string): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed)) {
    return 8;
  }

  return Math.min(100, Math.max(1, parsed));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
