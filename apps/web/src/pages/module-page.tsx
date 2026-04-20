import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { AppShell } from "../components/app-shell";
import { ModuleDocumentEditor } from "../components/module-document-editor";
import { PageInspector } from "../components/page-inspector";
import type {
  AiSuggestionResult,
  ApiClient,
  DerivedDraft,
  ValidationIssue,
  WorldModuleRecord
} from "../lib/api-client";
import { uiCopy } from "../lib/ui-copy";

function mergeSuggestionResults(
  left: AiSuggestionResult | null,
  right: AiSuggestionResult | null
): AiSuggestionResult | null {
  if (!left) {
    return right;
  }

  if (!right) {
    return left;
  }

  return {
    fieldSuggestions: [...left.fieldSuggestions, ...right.fieldSuggestions],
    contentSuggestions: [...left.contentSuggestions, ...right.contentSuggestions],
    referenceSuggestions: [...left.referenceSuggestions, ...right.referenceSuggestions],
    derivedDrafts: [...left.derivedDrafts, ...right.derivedDrafts]
  };
}

function createDraftModule(module: WorldModuleRecord, draft: DerivedDraft): WorldModuleRecord {
  const createdAt = new Date().toISOString();

  return {
    id: draft.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, ""),
    type: draft.type,
    title: draft.title,
    summary: draft.summary,
    parent_id: module.id,
    tags: [],
    references: [module.id],
    constraints: [],
    status: "draft",
    content: "",
    updated_at: createdAt,
    source: {
      kind: "derived",
      created_at: createdAt
    }
  };
}

export function ModulePage({
  api
}: {
  api: Pick<
    ApiClient,
    "getModule" | "saveModule" | "reviewProject" | "completeModule" | "deriveModule"
  >;
}) {
  const { projectId = "", moduleId = "" } = useParams();
  const [module, setModule] = useState<WorldModuleRecord | null>(null);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [result, setResult] = useState<AiSuggestionResult | null>(null);
  const [loadError, setLoadError] = useState<string>("");

  useEffect(() => {
    let isActive = true;

    async function loadModule() {
      try {
        const nextModule = await api.getModule(projectId, moduleId);

        if (isActive) {
          setModule(nextModule);
          setLoadError("");
        }
      } catch (error) {
        if (isActive) {
          setLoadError(error instanceof Error ? error.message : uiCopy.module.loadFailed);
        }
      }
    }

    void loadModule();

    return () => {
      isActive = false;
    };
  }, [api, moduleId, projectId]);

  if (loadError) {
    return <main className="page-state">{loadError}</main>;
  }

  if (!module) {
    return <main className="page-state">{uiCopy.module.loading}</main>;
  }

  return (
    <AppShell projectId={projectId} title={module.title}>
      <div className="module-layout">
        <ModuleDocumentEditor
          module={module}
          onChange={setModule}
          onSave={async (nextModule) => {
            await api.saveModule(projectId, nextModule);
            setModule(nextModule);
          }}
        />
        <PageInspector
          module={module}
          issues={issues}
          result={result}
          onReview={async () => {
            setIssues(await api.reviewProject(projectId));
          }}
          onComplete={async () => {
            const completed = await api.completeModule(projectId, module.id);
            const derived = await api.deriveModule(projectId, module.id);
            setResult(mergeSuggestionResults(completed, derived));
          }}
          onDerive={async () => {
            const derived = await api.deriveModule(projectId, module.id);
            setResult((current) => mergeSuggestionResults(current, derived));
          }}
          onApplyField={(field, value) =>
            setModule((current) => (current ? { ...current, [field]: value } : current))
          }
          onCreateDraft={async (draft) => {
            await api.saveModule(projectId, createDraftModule(module, draft));
          }}
        />
      </div>
    </AppShell>
  );
}
