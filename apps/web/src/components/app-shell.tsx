import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";

export function AppShell({
  projectId,
  title,
  children
}: PropsWithChildren<{
  projectId?: string;
  title: string;
}>) {
  return (
    <div className="app-shell">
      <aside className="app-shell__nav">
        <Link className="app-shell__brand" to="/">
          WorldCreator
        </Link>
        {projectId ? (
          <>
            <p className="app-shell__project-label">Project: {title}</p>
            <nav className="app-shell__project-nav">
              <Link to={`/projects/${projectId}`}>Home</Link>
            </nav>
          </>
        ) : null}
        <nav className="app-shell__global-nav">
          <Link to="/">Projects</Link>
          <Link to="/settings">Settings</Link>
        </nav>
      </aside>
      <main className="app-shell__content">{children}</main>
    </div>
  );
}
