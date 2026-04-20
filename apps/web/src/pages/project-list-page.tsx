import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ProjectCreateForm } from "../components/project-create-form";
import type { ApiClient, ProjectSummary } from "../lib/api-client";
import { openLabel, uiCopy } from "../lib/ui-copy";

export function ProjectListPage({ api }: { api: ApiClient }) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);

  useEffect(() => {
    api.listProjects().then(setProjects);
  }, [api]);

  return (
    <main>
      <h1>{uiCopy.projectList.heading}</h1>
      <ProjectCreateForm
        onCreate={async (input) => {
          const created = await api.createProject(input);
          setProjects((current) => [created, ...current]);
        }}
      />
      <ul>
        {projects.map((project) => (
          <li key={project.id}>
            <h2>{project.title}</h2>
            <p>{project.summary}</p>
            <Link to={`/projects/${project.id}`}>{openLabel(project.title)}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
