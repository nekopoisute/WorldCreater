import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, WorldMapRecord, WorldSummary } from "../lib/api-client";

export function MapLibraryPage({
  api
}: {
  api: Pick<ApiClient, "getWorld" | "listMaps" | "createMap" | "deleteMap">;
}) {
  const { worldId = "" } = useParams();
  const navigate = useNavigate();
  const [world, setWorld] = useState<WorldSummary | null>(null);
  const [maps, setMaps] = useState<WorldMapRecord[]>([]);
  const [title, setTitle] = useState("边疆地图册");
  const [style, setStyle] = useState<WorldMapRecord["style"]>("parchment");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    let isActive = true;

    async function load() {
      const [nextWorld, nextMaps] = await Promise.all([
        api.getWorld(worldId),
        api.listMaps(worldId)
      ]);

      if (!isActive) {
        return;
      }

      setWorld(nextWorld);
      setMaps(nextMaps);
    }

    void load();

    return () => {
      isActive = false;
    };
  }, [api, worldId]);

  if (!world) {
    return <main className="page-state">正在加载地图工坊...</main>;
  }

  return (
    <WorkbenchShell title={world.title} worldId={worldId} section="maps">
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">地图工坊</p>
            <h1>地图绘制</h1>
            <p className="wb-lead">先创建可编辑地图，再叠加地形、城市、标签与命名。</p>
          </div>
        </div>
        <form
          className="wb-stack"
          onSubmit={async (event) => {
            event.preventDefault();
            setIsCreating(true);

            try {
              const created = await api.createMap(worldId, { title, style });
              setMaps((current) => [created, ...current]);
              navigate(`/worlds/${worldId}/maps/${created.id}`);
            } finally {
              setIsCreating(false);
            }
          }}
        >
          <label className="wb-field">
            <span>地图标题</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} />
          </label>
          <label className="wb-field">
            <span>风格</span>
            <select
              value={style}
              onChange={(event) => setStyle(event.target.value as WorldMapRecord["style"])}
            >
              <option value="parchment">Parchment</option>
              <option value="ink">Ink</option>
              <option value="painted">Painted</option>
            </select>
          </label>
          <button className="wb-button" type="submit" disabled={isCreating}>
            {isCreating ? "创建中..." : "新建可编辑地图"}
          </button>
        </form>
      </section>

      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">地图库</p>
            <h2>已保存地图</h2>
          </div>
        </div>
        <ul className="wb-list">
          {maps.length === 0 ? <li>还没有地图。先在上面创建第一张可编辑地图。</li> : null}
          {maps.map((map) => (
            <li key={map.id}>
              <strong>{map.title}</strong>
              <span>{map.style}</span>
              <div className="wb-list__actions">
                <Link className="wb-button wb-button--ghost" to={`/worlds/${worldId}/maps/${map.id}`}>
                  打开
                </Link>
                <button
                  className="wb-button wb-button--danger"
                  type="button"
                  onClick={async () => {
                    await api.deleteMap(worldId, map.id);
                    setMaps((current) => current.filter((entry) => entry.id !== map.id));
                  }}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </WorkbenchShell>
  );
}
