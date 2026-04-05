import { BrowserRouter, Route, Routes } from "react-router-dom";
import { createApiClient } from "./lib/api-client";
import { ProjectListPage } from "./pages/project-list-page";

const api = createApiClient();

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProjectListPage api={api} />} />
      </Routes>
    </BrowserRouter>
  );
}
