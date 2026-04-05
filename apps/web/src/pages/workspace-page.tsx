import { useEffect, useMemo, useState } from "react";
import { ModuleEditor } from "../components/module-editor";
import { ModuleTree } from "../components/module-tree";
import type { ApiClient, WorldModuleRecord } from "../lib/api-client";

export function WorkspacePage({
  api,
  projectId
}: {
  api: Pick<ApiClient, "listModules" | "saveModule">;
  projectId: string;
}) {
  const [modules, setModules] = useState<WorldModuleRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    api.listModules(projectId).then((loaded) => {
      setModules(loaded);
      setSelectedId(loaded[0]?.id ?? null);
    });
  }, [api, projectId]);

  const selectedModule = useMemo(
    () => modules.find((module) => module.id === selectedId) ?? null,
    [modules, selectedId]
  );

  return (
    <main style={{ display: "grid", gridTemplateColumns: "240px 1fr 320px", gap: 16 }}>
      <ModuleTree
        modules={modules}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      <ModuleEditor
        module={selectedModule}
        onSave={async (nextModule) => {
          await api.saveModule(projectId, nextModule);
          setModules((current) =>
            current.map((module) =>
              module.id === nextModule.id ? nextModule : module
            )
          );
        }}
      />
      <aside>Intelligent panel comes next.</aside>
    </main>
  );
}
