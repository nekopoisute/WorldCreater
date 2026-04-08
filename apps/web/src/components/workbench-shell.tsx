import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";

type WorkbenchShellProps = PropsWithChildren<{
  title: string;
  worldId?: string;
  section?: string;
}>;

const SECTION_LABELS = [
  ["overview", "世界总览"],
  ["dimensions", "二十五维度"],
  ["maps", "地图与地区"],
  ["timeline", "时间线与事件"],
  ["factions", "势力与组织"],
  ["characters", "人物档案"],
  ["relationships", "关系网"],
  ["character-skills", "人物技能库"],
  ["ai-skills", "AI技能库"],
  ["packs", "卡包工坊"],
  ["generations", "生成记录"]
] as const;

export function WorkbenchShell({
  title,
  worldId,
  section,
  children
}: WorkbenchShellProps) {
  return (
    <div className="workbench-shell">
      <aside className="workbench-shell__rail">
        <Link className="workbench-shell__brand" to="/">
          Worldbuilding Workbench
        </Link>
        <p className="workbench-shell__eyebrow">Knowledge Workspace</p>
        <div className="workbench-shell__world">
          <span className="workbench-shell__world-label">Current</span>
          <strong>{title}</strong>
        </div>
        <nav className="workbench-shell__nav">
          {SECTION_LABELS.map(([id, label]) => {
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
          <Link to="/">世界列表</Link>
          <Link to="/settings">LLM 设置</Link>
        </nav>
      </aside>
      <main className="workbench-shell__main">{children}</main>
    </div>
  );
}
