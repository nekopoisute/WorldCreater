import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";
import { uiCopy } from "../lib/ui-copy";

type WorkbenchShellProps = PropsWithChildren<{
  title: string;
  worldId?: string;
  section?: string;
  fullscreen?: boolean;
}>;

const SECTION_LABELS = uiCopy.workbench.sections;

export function WorkbenchShell({
  title,
  worldId,
  section,
  fullscreen = false,
  children
}: WorkbenchShellProps) {
  if (fullscreen) {
    return (
      <div className="workbench-shell workbench-shell--fullscreen">
        <main className="workbench-shell__main workbench-shell__main--fullscreen">{children}</main>
      </div>
    );
  }

  return (
    <div className="workbench-shell">
      <aside className="workbench-shell__rail">
        <Link className="workbench-shell__brand" to="/">
          {uiCopy.workbench.brand}
        </Link>
        <p className="workbench-shell__eyebrow">{uiCopy.workbench.eyebrow}</p>
        <div className="workbench-shell__world">
          <span className="workbench-shell__world-label">
            {uiCopy.workbench.currentPage}
          </span>
          <strong>{title}</strong>
        </div>
        <nav className="workbench-shell__nav workbench-shell__nav--packed">
          {SECTION_LABELS.map(({ id, label }) => {
            const href =
              !worldId
                ? "/settings"
                : id === "overview"
                  ? `/worlds/${worldId}`
                  : id === "dimensions"
                    ? `/worlds/${worldId}/dimensions`
                    : id === "maps"
                      ? `/worlds/${worldId}/maps`
                      : id === "timeline"
                        ? `/worlds/${worldId}/timeline`
                        : id === "factions"
                          ? `/worlds/${worldId}/factions`
                          : id === "characters"
                            ? `/worlds/${worldId}/characters`
                            : id === "relationships"
                              ? `/worlds/${worldId}/relationships`
                              : id === "items"
                                ? `/worlds/${worldId}/items`
                                : id === "flora"
                                  ? `/worlds/${worldId}/flora`
                                  : id === "character-skills"
                                    ? `/worlds/${worldId}/character-skills`
                                    : id === "ai-skills"
                                      ? `/worlds/${worldId}/ai-skills`
                                      : id === "packs"
                                        ? `/worlds/${worldId}/packs`
                                        : id === "generations"
                                          ? `/worlds/${worldId}/generations`
                                          : `/worlds/${worldId}`;

            return (
              <Link
                key={id}
                className={`workbench-shell__nav-link${section === id ? " is-active" : ""}`}
                to={href}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <nav className="workbench-shell__footer-nav">
          <Link to="/">{uiCopy.workbench.worldList}</Link>
          <Link to="/settings">{uiCopy.app.settings}</Link>
        </nav>
      </aside>
      <main className="workbench-shell__main">{children}</main>
    </div>
  );
}
