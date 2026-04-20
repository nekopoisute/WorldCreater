import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { AiSkillForm } from "../components/ai-skill-form";
import { EntityLibraryModal } from "../components/entity-library-modal";
import { WorkbenchShell } from "../components/workbench-shell";
import type { AiSkillRecord, ApiClient } from "../lib/api-client";

type AiSkillDraft = Omit<AiSkillRecord, "updated_at">;

type AiSkillModalState =
  | {
      mode: "create" | "edit";
      draft: AiSkillDraft;
    }
  | null;

export function AiSkillLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listAiSkills" | "saveAiSkill" | "deleteEntity">;
}) {
  const { worldId = "" } = useParams();
  const [skills, setSkills] = useState<AiSkillRecord[]>([]);
  const [modalState, setModalState] = useState<AiSkillModalState>(null);
  const [isSaving, setIsSaving] = useState(false);
  const mutationVersionRef = useRef(0);

  useEffect(() => {
    let isActive = true;
    const requestVersion = mutationVersionRef.current;

    void api.listAiSkills(worldId).then((loadedSkills) => {
      if (!isActive || mutationVersionRef.current !== requestVersion) {
        return;
      }

      setSkills(loadedSkills);
    });

    return () => {
      isActive = false;
    };
  }, [api, worldId]);

  const activeDraft = modalState?.draft ?? null;
  const isCreating = modalState?.mode === "create";
  const activeTitle = isCreating ? "新建 AI 技能" : "编辑 AI 技能";

  const createDraft = (): AiSkillDraft => ({
    id: `ai-skill-${Date.now()}`,
    kind: "ai-skill",
    title: "未命名 AI 技能",
    prompt: "请在这里描述技能要生成的内容、语气和输出要求。",
    output_format: "markdown"
  });

  const editDraft = (skill: AiSkillRecord): AiSkillDraft => {
    const { updated_at: _updatedAt, ...draft } = skill;
    return draft;
  };

  const handleSave = async () => {
    if (!activeDraft) {
      return;
    }

    mutationVersionRef.current += 1;
    setIsSaving(true);
    try {
      const saved = await api.saveAiSkill(worldId, activeDraft);
      setSkills((current) => {
        const index = current.findIndex((skill) => skill.id === saved.id);
        if (index === -1) {
          return [...current, saved];
        }
        const next = [...current];
        next[index] = saved;
        return next;
      });
      setModalState(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (skill: AiSkillRecord) => {
    const confirmed = window.confirm(`确定删除 AI 技能“${skill.title}”吗？`);
    if (!confirmed) {
      return;
    }

    await api.deleteEntity(worldId, "ai-skill", skill.id);
    mutationVersionRef.current += 1;
    setSkills((current) => current.filter((item) => item.id !== skill.id));
  };

  const inlineCreateEntry = (
    <li>
      <strong>立即新建 AI 技能</strong>
      <span>快速建立提示词模板，支持 Markdown 或 JSON 输出。</span>
      <div className="wb-list__actions">
        <button
          className="wb-button"
          type="button"
          onClick={() => setModalState({ mode: "create", draft: createDraft() })}
        >
          立即新建
        </button>
      </div>
    </li>
  );

  return (
    <WorkbenchShell title="AI 技能库" worldId={worldId} section="ai-skills">
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">AI 技能库</p>
            <h1>AI 技能库</h1>
            <p className="wb-lead">管理世界中的 AI 技能，支持快速新建与编辑。</p>
          </div>
          <button
            className="wb-button"
            type="button"
            onClick={() => setModalState({ mode: "create", draft: createDraft() })}
          >
            新建 AI 技能
          </button>
        </div>
        <ul className="wb-list">
          {skills.length === 0 ? (
            <li>
              <strong>还没有 AI 技能</strong>
              <span>先创建一条 AI 技能，然后补充提示词与输出格式。</span>
              <div className="wb-list__actions">
                <button
                  className="wb-button"
                  type="button"
                  onClick={() => setModalState({ mode: "create", draft: createDraft() })}
                >
                  立即新建
                </button>
              </div>
            </li>
          ) : (
            <>
              {inlineCreateEntry}
              {skills.map((skill) => (
                <li key={skill.id}>
                  <strong>{skill.title}</strong>
                  <span>{skill.output_format === "markdown" ? "Markdown" : "JSON"}</span>
                  <div className="wb-list__actions">
                    <button
                      className="wb-button"
                      type="button"
                      onClick={() => setModalState({ mode: "edit", draft: editDraft(skill) })}
                    >
                      编辑
                    </button>
                    <button
                      className="wb-button wb-button--danger"
                      type="button"
                      onClick={() => void handleDelete(skill)}
                    >
                      删除
                    </button>
                  </div>
                </li>
              ))}
            </>
          )}
        </ul>
      </section>
      {activeDraft ? (
        <EntityLibraryModal title={activeTitle} onClose={() => setModalState(null)}>
          <AiSkillForm
            draft={activeDraft}
            onChange={(nextDraft) =>
              setModalState((current) => (current ? { ...current, draft: nextDraft } : current))
            }
            onSubmit={() => void handleSave()}
            onCancel={() => setModalState(null)}
            submitLabel={isCreating ? "保存技能" : "保存修改"}
            isSaving={isSaving}
          />
        </EntityLibraryModal>
      ) : null}
    </WorkbenchShell>
  );
}
