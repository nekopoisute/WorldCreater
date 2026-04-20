import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AppShell } from "../components/app-shell";
import type { ApiClient, WorldModuleRecord } from "../lib/api-client";
import { getCollectionLabel } from "../lib/ui-copy";

export function CollectionPage({
  api
}: {
  api: Pick<ApiClient, "listModules">;
}) {
  const { projectId = "", collectionId = "" } = useParams();
  const [modules, setModules] = useState<WorldModuleRecord[]>([]);

  useEffect(() => {
    api.listModules(projectId).then(setModules);
  }, [api, projectId]);

  const collectionType = collectionId.startsWith("type-")
    ? collectionId.slice("type-".length)
    : collectionId;
  const collectionLabel = getCollectionLabel(collectionType);
  const filteredModules = modules.filter((module) => module.type === collectionType);

  return (
    <AppShell projectId={projectId} title={collectionLabel}>
      <section className="hero-card">
        <p className="eyebrow">{collectionLabel}</p>
        <h1>{collectionLabel}</h1>
      </section>
      <section className="home-card">
        <ul className="home-card__list">
          {filteredModules.map((module) => (
            <li key={module.id}>
              <Link to={`/projects/${projectId}/pages/${module.id}`}>{module.title}</Link>
              <p>{module.summary}</p>
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}
