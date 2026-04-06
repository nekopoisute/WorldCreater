import { BrowserRouter, Route, Routes } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { ProjectListPage } from "./pages/project-list-page";
import { ProjectHomePage } from "./pages/project-home-page";
import { SettingsPage } from "./pages/settings-page";
import { CollectionPage } from "./pages/collection-page";
import { ModulePage } from "./pages/module-page";

const api = createApiClient();

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/" element={<ProjectListPage api={api} />} />
        <Route path="/projects/:projectId" element={<ProjectHomePage api={api} />} />
        <Route
          path="/projects/:projectId/collections/:collectionId"
          element={<CollectionPage api={api} />}
        />
        <Route path="/projects/:projectId/pages/:moduleId" element={<ModulePage api={api} />} />
        <Route path="/settings" element={<SettingsPage api={api} />} />
      </Routes>
    </BrowserRouter>
  );
}
