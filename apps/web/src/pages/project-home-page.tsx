import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppShell } from "../components/app-shell";
import { CollectionRail } from "../components/collection-rail";
import { ProjectHomeCard } from "../components/project-home-card";
import type { ApiClient, ProjectHomePayload, WorldModuleRecord } from "../lib/api-client";
import { uiCopy } from "../lib/ui-copy";

function createStarterModule(existingIds: Set<string>): WorldModuleRecord {
  const createdAt = new Date().toISOString();
  let id = "untitled-page";

  if (existingIds.has(id)) {
    id = `untitled-page-${Date.now()}`;
  }

  return {
    id,
    type: "rule",
    title: uiCopy.projectHome.untitledPage,
    summary: "",
    parent_id: null,
    tags: [],
    references: [],
    constraints: [],
    status: "draft",
    content: "",
    updated_at: createdAt,
    source: {
      kind: "user",
      created_at: createdAt
    }
  };
}

export function ProjectHomePage({
  api
}: {
  api: Pick<ApiClient, "getProjectHome" | "saveModule">;
}) {
  const { projectId = "" } = useParams();
  const navigate = useNavigate();
  const [home, setHome] = useState<ProjectHomePayload | null>(null);
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    api.getProjectHome(projectId).then(setHome);
  }, [api, projectId]);

  if (!home) {
    return <main className="page-state">{uiCopy.projectHome.loading}</main>;
  }

  const hasModules =
    home.collections.some((collection) => collection.count > 0) ||
    home.recent_modules.length > 0 ||
    home.pinned_modules.length > 0;

  async function saveAndOpen(module: WorldModuleRecord): Promise<void> {
    setIsCreating(true);
    setCreateError("");

    try {
      await api.saveModule(projectId, module);
      navigate(`/projects/${projectId}/pages/${module.id}`);
    } catch (error) {
      setCreateError(error instanceof Error ? error.message : uiCopy.projectHome.createFailed);
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <AppShell projectId={projectId} title={home.project.title}>
      <section className="hero-card">
        <p className="eyebrow">{uiCopy.projectHome.eyebrow}</p>
        <h1>{home.project.title}</h1>
        <p>{home.project.summary}</p>
        <div className="hero-card__actions">
          <button
            type="button"
            onClick={() =>
              saveAndOpen(
                createStarterModule(
                  new Set(
                    [...home.recent_modules, ...home.pinned_modules].map((module) => module.id)
                  )
                )
              )
            }
            disabled={isCreating}
          >
            {isCreating
              ? uiCopy.actions.creating
              : hasModules
                ? uiCopy.actions.createNewPage
                : uiCopy.actions.createFirstPage}
          </button>
          {!hasModules ? <p className="hero-card__hint">{uiCopy.projectHome.hint}</p> : null}
        </div>
        {createError ? <p className="inline-status">{createError}</p> : null}
      </section>
      <section className="content-grid">
        <ProjectHomeCard
          title={uiCopy.projectHome.recentPages}
          modules={home.recent_modules}
          projectId={projectId}
        />
        <ProjectHomeCard
          title={uiCopy.projectHome.pinnedPages}
          modules={home.pinned_modules}
          projectId={projectId}
        />
        <CollectionRail projectId={projectId} collections={home.collections} />
      </section>
    </AppShell>
  );
}
