import { Link } from "react-router-dom";
import type { WorldModuleRecord } from "../lib/api-client";

export function ProjectHomeCard({
  title,
  modules,
  projectId
}: {
  title: string;
  modules: WorldModuleRecord[];
  projectId: string;
}) {
  return (
    <section className="home-card">
      <h2>{title}</h2>
      {modules.length > 0 ? (
        <ul className="home-card__list">
          {modules.map((module) => (
            <li key={module.id}>
              <Link to={`/projects/${projectId}/pages/${module.id}`}>{module.title}</Link>
              <p>{module.summary}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="home-card__empty">No pages here yet.</p>
      )}
    </section>
  );
}
