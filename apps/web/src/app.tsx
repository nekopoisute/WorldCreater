import { BrowserRouter, Route, Routes, useParams } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { ProjectListPage } from "./pages/project-list-page";
import { SettingsPage } from "./pages/settings-page";
import { WorkspacePage } from "./pages/workspace-page";

const api = createApiClient();

function WorkspaceRoute() {
  const { projectId = "" } = useParams();
  return <WorkspacePage api={api} projectId={projectId} />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProjectListPage api={api} />} />
        <Route path="/projects/:projectId" element={<WorkspaceRoute />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Routes>
    </BrowserRouter>
  );
}
