import { useEffect, useMemo, useState } from "react";
import { IntelligentPanel } from "../components/intelligent-panel";
import { ModuleEditor } from "../components/module-editor";
import { ModuleTree } from "../components/module-tree";
import type {
  AiSuggestionResult,
  ApiClient,
  ValidationIssue,
  WorldModuleRecord
} from "../lib/api-client";

export function WorkspacePage({
  api,
  projectId
}: {
  api: Pick<
    ApiClient,
    | "listModules"
    | "saveModule"
    | "reviewProject"
    | "completeModule"
    | "deriveModule"
  >;
  projectId: string;
}) {
  const [modules, setModules] = useState<WorldModuleRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);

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

  function applyFieldSuggestion(field: string, value: string): void {
    if (!selectedId) {
      return;
    }

    if (field !== "title" && field !== "summary" && field !== "content") {
      return;
    }

    setModules((current) =>
      current.map((module) =>
        module.id === selectedId ? { ...module, [field]: value } : module
      )
    );
  }

  function emptyAiResult(): AiSuggestionResult {
    return {
      fieldSuggestions: [],
      contentSuggestions: [],
      referenceSuggestions: [],
      derivedDrafts: []
    };
  }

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
      <IntelligentPanel
        selectedModule={selectedModule}
        issues={issues}
        onSelectIssue={(issue) => {
          setSelectedId(issue.module_id);
        }}
        onReview={async () => {
          const nextIssues = await api.reviewProject(projectId);
          setIssues(nextIssues);
          return nextIssues;
        }}
        onComplete={() =>
          selectedId
            ? api.completeModule(projectId, selectedId)
            : Promise.resolve(emptyAiResult())
        }
        onDerive={() =>
          selectedId
            ? api.deriveModule(projectId, selectedId)
            : Promise.resolve(emptyAiResult())
        }
        onApplyField={applyFieldSuggestion}
      />
    </main>
  );
}
