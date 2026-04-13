import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppShell } from "../components/app-shell";
import { CollectionRail } from "../components/collection-rail";
import { ProjectHomeCard } from "../components/project-home-card";
import type { ApiClient, ProjectHomePayload, WorldModuleRecord } from "../lib/api-client";

function createStarterModule(existingIds: Set<string>): WorldModuleRecord {
  const createdAt = new Date().toISOString();
  let id = "untitled-page";

  if (existingIds.has(id)) {
    id = `untitled-page-${Date.now()}`;
  }

  return {
    id,
    type: "rule",
    title: "Untitled Page",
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
    return <main className="page-state">Loading project home...</main>;
  }

  const hasModules =
    home.collections.some((collection) => collection.count > 0) ||
    home.recent_modules.length > 0 ||
    home.pinned_modules.length > 0;

  return (
    <AppShell projectId={projectId} title={home.project.title}>
      <section className="hero-card">
        <p className="eyebrow">Project Home</p>
        <h1>{home.project.title}</h1>
        <p>{home.project.summary}</p>
        <div className="hero-card__actions">
          <button
            type="button"
            onClick={async () => {
              setIsCreating(true);
              setCreateError("");

              try {
                const starter = createStarterModule(
                  new Set(
                    [...home.recent_modules, ...home.pinned_modules].map((module) => module.id)
                  )
                );
                await api.saveModule(projectId, starter);
                navigate(`/projects/${projectId}/pages/${starter.id}`);
              } catch (error) {
                setCreateError(
                  error instanceof Error ? error.message : "Failed to create the first page."
                );
              } finally {
                setIsCreating(false);
              }
            }}
            disabled={isCreating}
          >
            {isCreating
              ? "Creating..."
              : hasModules
                ? "Create New Page"
                : "Create First Page"}
          </button>
          {!hasModules ? (
            <p className="hero-card__hint">
              Start with one canonical page. You can branch factions, characters, and
              events from it later.
            </p>
          ) : null}
        </div>
        {createError ? <p className="inline-status">{createError}</p> : null}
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
