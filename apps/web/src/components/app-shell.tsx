import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";
import { uiCopy } from "../lib/ui-copy";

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
          {uiCopy.app.brand}
        </Link>
        {projectId ? (
          <>
            <p className="app-shell__project-label">
              {uiCopy.app.projectLabel}
              {title}
            </p>
            <nav className="app-shell__project-nav">
              <Link to={`/projects/${projectId}`}>{uiCopy.app.home}</Link>
            </nav>
          </>
        ) : null}
        <nav className="app-shell__global-nav">
          <Link to="/">{uiCopy.app.projects}</Link>
          <Link to="/settings">{uiCopy.app.settings}</Link>
        </nav>
      </aside>
      <main className="app-shell__content">{children}</main>
    </div>
  );
}
