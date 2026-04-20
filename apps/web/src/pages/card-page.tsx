import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { CardEditorTabs } from "../components/card-editor-tabs";
import { CardLibraryPanel } from "../components/card-library-panel";
import { ReferenceGraphPanel } from "../components/reference-graph-panel";
import { SuggestionDraftPanel } from "../components/suggestion-draft-panel";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, GenerationTaskRecord, WorldCardRecord } from "../lib/api-client";

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function getCardSection(
  card: WorldCardRecord
): "overview" | "maps" | "factions" | "relationships" | "characters" | "items" | "flora" {
  if (
    card.type === "region" ||
    card.type === "map-region" ||
    card.type === "settlement" ||
    card.type === "resource-site"
  ) {
    return "maps";
  }

  if (card.type === "faction") {
    return "factions";
  }

  if (card.type === "custom" && readString(card.fields.library) === "relationship") {
    return "relationships";
  }

  if (card.type === "character") {
    return "characters";
  }

  if (card.type === "item") {
    return "items";
  }

  if (card.type === "flora") {
    return "flora";
  }

  return "overview";
}

function getCardListPath(worldId: string, card: WorldCardRecord): string {
  const section = getCardSection(card);

  if (section === "maps") {
    return `/worlds/${worldId}/maps`;
  }

  if (section === "factions") {
    return `/worlds/${worldId}/factions`;
  }

  if (section === "relationships") {
    return `/worlds/${worldId}/relationships`;
  }

  if (section === "items") {
    return `/worlds/${worldId}/items`;
  }

  if (section === "flora") {
    return `/worlds/${worldId}/flora`;
  }

  if (section === "characters") {
    return `/worlds/${worldId}/characters`;
  }

  return `/worlds/${worldId}`;
}

export function CardPage({
  api
}: {
  api: Pick<ApiClient, "getCard" | "listCards" | "saveCard" | "runSkill" | "uploadAsset" | "generateImage" | "generateImagePrompt">;
}) {
  const { worldId = "", cardId = "" } = useParams();
  const location = useLocation();
  const [card, setCard] = useState<WorldCardRecord | null>(null);
  const [cards, setCards] = useState<WorldCardRecord[]>([]);
  const [draft, setDraft] = useState<GenerationTaskRecord | null>(null);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSaveMessage("");
    setSaveError("");
    void api.getCard(worldId, cardId).then(setCard);
    void api.listCards(worldId).then(setCards);
  }, [api, cardId, worldId]);

  const explicitReturnTo = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const raw = params.get("returnTo");

    if (!raw || !raw.startsWith(`/worlds/${worldId}/`)) {
      return null;
    }

    return raw;
  }, [location.search, worldId]);

  const returnTo = useMemo(
    () => explicitReturnTo ?? (card ? getCardListPath(worldId, card) : `/worlds/${worldId}`),
    [card, explicitReturnTo, worldId]
  );
  const section = card ? getCardSection(card) : "overview";

  if (!card) {
    return <main className="page-state">正在加载卡片...</main>;
  }

  return (
    <WorkbenchShell title={card.title} worldId={worldId} section={section}>
      <div className="workbench-columns">
        <div className="workbench-stack">
          <CardEditorTabs
            card={card}
            returnTo={returnTo}
            saveError={saveError}
            saveMessage={saveMessage}
            isSaving={isSaving}
            worldId={worldId}
            api={api}
            onChange={(next) => {
              setCard(next);
              setSaveMessage("");
              setSaveError("");
            }}
            onSave={async (next) => {
              setSaveMessage("");
              setSaveError("");
              setIsSaving(true);

              try {
                await api.saveCard(worldId, next);
                setCard(next);
                setSaveMessage("已保存。");
              } catch {
                setSaveError("保存失败，请重试。");
              } finally {
                setIsSaving(false);
              }
            }}
          />
          <SuggestionDraftPanel
            draft={draft}
            onRun={async () => {
              const nextDraft = await api.runSkill({
                worldId,
                scope: "card",
                targetId: card.id,
                skillId: "expand-card"
              });
              setDraft(nextDraft);
            }}
            onAdoptSummary={async (summary) => {
              const next = {
                ...card,
                summary
              };
              setSaveMessage("");
              setSaveError("");

              try {
                await api.saveCard(worldId, next);
                setCard(next);
                setSaveMessage("已保存。");
              } catch {
                setSaveError("保存失败，请重试。");
              }
            }}
          />
        </div>
        <div className="workbench-stack">
          <ReferenceGraphPanel card={card} />
          <CardLibraryPanel
            worldId={worldId}
            cards={cards.filter((entry) => entry.id !== card.id)}
          />
        </div>
      </div>
    </WorkbenchShell>
  );
}
