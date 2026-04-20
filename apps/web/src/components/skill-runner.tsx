import type { SkillRecord } from "../lib/api-client";

export function SkillRunner({
  skills,
  onRun
}: {
  skills: SkillRecord[];
  onRun(skillId: string): Promise<void>;
}) {
  return (
    <section className="wb-card">
      <p className="wb-kicker">技能库</p>
      <h2>选择一个技能执行</h2>
      <ul className="wb-list">
        {skills.map((skill) => (
          <li key={skill.id}>
            <strong>{skill.title}</strong>
            <span>{skill.scope}</span>
            <button className="wb-button" onClick={() => void onRun(skill.id)} type="button">
              Run {skill.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
