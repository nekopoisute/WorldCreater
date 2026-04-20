import { useState } from "react";
import type { CharacterProfileRecord, CharacterSkillRecord } from "../lib/api-client";

function clampSkillValue(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(5, Math.max(0, value));
}

export function CharacterSkillTable({
  rows,
  skills,
  onChange
}: {
  rows: CharacterProfileRecord["skills"];
  skills: CharacterSkillRecord[];
  onChange(rows: CharacterProfileRecord["skills"]): void;
}) {
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const assignedSkillIds = new Set(rows.map((row) => row.skill_id));
  const availableSkills = skills.filter((skill) => !assignedSkillIds.has(skill.id));
  const skillIdToRecord = new Map(skills.map((skill) => [skill.id, skill]));

  function handleAddSkill() {
    const skillId = selectedSkillId || availableSkills[0]?.id;

    if (!skillId || assignedSkillIds.has(skillId)) {
      return;
    }

    onChange([
      ...rows,
      {
        skill_id: skillId,
        value: 0,
        description: ""
      }
    ]);
    setSelectedSkillId("");
  }

  function handleUpdateRow(
    index: number,
    nextRow: CharacterProfileRecord["skills"][number]
  ) {
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? nextRow : row)));
  }

  function handleRemoveRow(index: number) {
    onChange(rows.filter((_, rowIndex) => rowIndex !== index));
  }

  return (
    <section className="character-subsection">
      <h3>{"\u4eba\u7269\u6280\u80fd"}</h3>
      <div className="character-skill-table__toolbar">
        <label className="wb-field">
          <span>{"\u9009\u62e9\u4eba\u7269\u6280\u80fd"}</span>
          <select
            disabled={availableSkills.length === 0}
            value={selectedSkillId}
            onChange={(event) => setSelectedSkillId(event.target.value)}
          >
            <option value="">
              {availableSkills.length === 0
                ? "\u6280\u80fd\u5e93\u6682\u65e0\u53ef\u6dfb\u52a0\u6280\u80fd"
                : "\u8bf7\u9009\u62e9\u6280\u80fd"}
            </option>
            {availableSkills.map((skill) => (
              <option key={skill.id} value={skill.id}>
                {skill.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="wb-button wb-button--compact"
          disabled={availableSkills.length === 0}
          type="button"
          onClick={handleAddSkill}
        >
          {"\u6dfb\u52a0\u6280\u80fd"}
        </button>
      </div>
      <ul className="wb-list character-skill-table__rows">
        {rows.length === 0 ? (
          <li>{"\u5c1a\u672a\u6307\u5b9a\u4eba\u7269\u6280\u80fd\u3002"}</li>
        ) : (
          rows.map((row, index) => {
            const skill = skillIdToRecord.get(row.skill_id);

            return (
              <li className="character-skill-table__row" key={row.skill_id}>
                <strong>{skill?.name ?? row.skill_id}</strong>
                {skill?.category ? <span className="wb-tag">{skill.category}</span> : null}
                {skill?.description ? <span>{skill.description}</span> : null}
                <label className="wb-field">
                  <span>{"等级（0–5）"}</span>
                  <input
                    max={5}
                    min={0}
                    type="number"
                    value={row.value}
                    onChange={(event) =>
                      handleUpdateRow(index, {
                        ...row,
                        value: clampSkillValue(event.target.valueAsNumber)
                      })
                    }
                  />
                </label>
                <label className="wb-field">
                  <span>{"\u6280\u80fd\u63cf\u8ff0"}</span>
                  <textarea
                    rows={3}
                    value={row.description}
                    onChange={(event) =>
                      handleUpdateRow(index, {
                        ...row,
                        description: event.target.value
                      })
                    }
                  />
                </label>
                <button
                  className="wb-button wb-button--ghost wb-button--compact"
                  type="button"
                  onClick={() => handleRemoveRow(index)}
                >
                  {"\u79fb\u9664\u6280\u80fd"}
                </button>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
