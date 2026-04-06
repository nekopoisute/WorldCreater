import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AppShell } from "../components/app-shell";
import { CollectionRail } from "../components/collection-rail";
import { ProjectHomeCard } from "../components/project-home-card";
import type { ApiClient, ProjectHomePayload } from "../lib/api-client";

export function ProjectHomePage({
  api
}: {
  api: Pick<ApiClient, "getProjectHome">;
}) {
  const { projectId = "" } = useParams();
  const [home, setHome] = useState<ProjectHomePayload | null>(null);

  useEffect(() => {
    api.getProjectHome(projectId).then(setHome);
  }, [api, projectId]);

  if (!home) {
    return <main className="page-state">Loading project home...</main>;
  }

  return (
    <AppShell projectId={projectId} title={home.project.title}>
      <section className="hero-card">
        <p className="eyebrow">Project Home</p>
        <h1>{home.project.title}</h1>
        <p>{home.project.summary}</p>
      </section>
      <section className="content-grid">
        <ProjectHomeCard
          title="Recent Pages"
          modules={home.recent_modules}
          projectId={projectId}
        />
        <ProjectHomeCard
          title="Pinned Pages"
          modules={home.pinned_modules}
          projectId={projectId}
        />
        <CollectionRail projectId={projectId} collections={home.collections} />
      </section>
    </AppShell>
  );
}
