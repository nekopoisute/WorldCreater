import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { CharacterSkillForm } from "../components/character-skill-form";
import { EntityLibraryModal } from "../components/entity-library-modal";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, CharacterSkillRecord } from "../lib/api-client";

type CharacterSkillModalState =
  | {
      mode: "create" | "edit";
      draft: CharacterSkillRecord;
    }
  | null;

export function CharacterSkillLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listCharacterSkills" | "saveCharacterSkill" | "deleteEntity">;
}) {
  const { worldId = "" } = useParams();
  const [skills, setSkills] = useState<CharacterSkillRecord[]>([]);
  const [modalState, setModalState] = useState<CharacterSkillModalState>(null);
  const [isSaving, setIsSaving] = useState(false);
  const mutationVersionRef = useRef(0);

  useEffect(() => {
    let isActive = true;
    const requestVersion = mutationVersionRef.current;

    void api.listCharacterSkills(worldId).then((loadedSkills) => {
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
  const activeTitle = isCreating ? "新建人物技能" : "编辑人物技能";

  const createDraft = () => {
    const createdAt = new Date().toISOString();
    return {
      id: `character-skill-${Date.now()}`,
      kind: "character-skill" as const,
      name: "未命名技能",
      category: "通用",
      description: "",
      prerequisites: "",
      source: "",
      restrictions: "",
      created_at: createdAt
    };
  };

  const handleSave = async () => {
    if (!activeDraft) {
      return;
    }

    mutationVersionRef.current += 1;
    setIsSaving(true);
    try {
      const saved = await api.saveCharacterSkill(worldId, activeDraft);
      setSkills((current) => {
        const index = current.findIndex((skill) => skill.id === saved.id);
        if (index === -1) {
          return [...current, saved];
        }
        const next = [...current];
        next[index] = { ...saved, created_at: current[index].created_at };
        return next;
      });
      setModalState(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (skill: CharacterSkillRecord) => {
    const confirmed = window.confirm(`确定删除技能「${skill.name}」吗？`);
    if (!confirmed) {
      return;
    }

    await api.deleteEntity(worldId, "character-skill", skill.id);
    mutationVersionRef.current += 1;
    setSkills((current) => current.filter((item) => item.id !== skill.id));
  };

  return (
    <WorkbenchShell title="人物技能库" worldId={worldId} section="character-skills">
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">人物技能库</p>
            <h1>人物技能库</h1>
            <p className="wb-lead">管理世界中可用的角色技能，支持快速新建与编辑。</p>
          </div>
          <button
            className="wb-button"
            type="button"
            onClick={() => setModalState({ mode: "create", draft: createDraft() })}
          >
            新建技能
          </button>
        </div>
        <ul className="wb-list">
          {skills.length === 0 ? (
            <li>
              <strong>还没有人物技能</strong>
              <span>先创建一条技能，随后补充详细信息。</span>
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
            skills.map((skill) => (
              <li key={skill.id}>
                <strong>{skill.name}</strong>
                <span>{skill.category}</span>
                <div className="wb-list__actions">
                  <button
                    className="wb-button"
                    type="button"
                    onClick={() => setModalState({ mode: "edit", draft: { ...skill } })}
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
            ))
          )}
        </ul>
      </section>
      {activeDraft ? (
        <EntityLibraryModal title={activeTitle} onClose={() => setModalState(null)}>
          <CharacterSkillForm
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
