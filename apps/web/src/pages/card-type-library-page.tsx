import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, WorldCardRecord } from "../lib/api-client";
import { buildStarterCard } from "../lib/worldbuilding-catalog";
import { defaultCardTitles, uiCopy } from "../lib/ui-copy";

export function CardTypeLibraryPage({
  api,
  cardType,
  section,
  title,
  createLabel,
  emptyCopy,
  matches,
  createCard
}: {
  api: Pick<ApiClient, "listCards" | "saveCard" | "deleteCard">;
  cardType: WorldCardRecord["type"];
  section:
    | "maps"
    | "timeline"
    | "factions"
    | "relationships"
    | "characters"
    | "items"
    | "flora";
  title: string;
  createLabel: string;
  emptyCopy: string;
  matches?: (card: WorldCardRecord) => boolean;
  createCard?: (cardId: string, createdAt: string) => WorldCardRecord;
}) {
  const { worldId = "" } = useParams();
  const [cards, setCards] = useState<WorldCardRecord[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);

  useEffect(() => {
    let isActive = true;

    void api
      .listCards(worldId)
      .then((nextCards) => {
        if (!isActive) {
          return;
        }

        setCards(nextCards);
      })
      .catch(() => {
        if (!isActive) {
          return;
        }

        setErrorMessage(uiCopy.cardLibrary.loadingFailed);
      });

    return () => {
      isActive = false;
    };
  }, [api, worldId]);

  const visibleCards = useMemo(
    () => cards.filter(matches ?? ((card) => card.type === cardType)),
    [cardType, cards, matches]
  );
  const visibleCardIds = visibleCards.map((card) => card.id);
  const selectedVisibleIds = selectedIds.filter((id) => visibleCardIds.includes(id));
  const isAllVisibleSelected =
    visibleCards.length > 0 && selectedVisibleIds.length === visibleCards.length;

  const clearFeedback = () => {
    setStatusMessage("");
    setErrorMessage("");
  };

  const handleCreate = async () => {
    clearFeedback();
    setIsDeleteConfirmVisible(false);
    setIsCreating(true);

    try {
      const createdAt = new Date().toISOString();
      const cardId = `${cardType}-${Date.now()}`;
      const nextCard =
        createCard?.(cardId, createdAt) ??
        buildStarterCard(cardType, defaultCardTitles[cardType], cardId, createdAt);

      await api.saveCard(worldId, nextCard);
      setCards((current) => [nextCard, ...current]);
      setStatusMessage(
        `${uiCopy.cardLibrary.createdPrefix}${nextCard.title}${uiCopy.cardLibrary.createdSuffix}`
      );
    } catch {
      setErrorMessage(uiCopy.cardLibrary.createFailed);
    } finally {
      setIsCreating(false);
    }
  };

  const toggleSelection = (cardId: string, checked: boolean) => {
    setSelectedIds((current) => {
      if (checked) {
        return current.includes(cardId) ? current : [...current, cardId];
      }

      return current.filter((entry) => entry !== cardId);
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(visibleCardIds);
      return;
    }

    setSelectedIds([]);
  };

  const confirmDeleteSelection = async () => {
    if (selectedVisibleIds.length === 0) {
      return;
    }

    clearFeedback();
    setIsDeleting(true);

    try {
      await Promise.all(selectedVisibleIds.map((cardId) => api.deleteCard(worldId, cardId)));
      setCards((current) => current.filter((card) => !selectedVisibleIds.includes(card.id)));
      setSelectedIds([]);
      setIsDeleteConfirmVisible(false);
      setStatusMessage(
        `${uiCopy.cardLibrary.deletedPrefix}${selectedVisibleIds.length}${uiCopy.cardLibrary.deletedSuffix}`
      );
    } catch {
      setErrorMessage(uiCopy.cardLibrary.deleteFailed);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <WorkbenchShell title={title} worldId={worldId} section={section}>
      <section className="wb-card">
        <div className="wb-section-heading">
          <div>
            <p className="wb-kicker">{uiCopy.cardLibrary.sectionKicker}</p>
            <h1>{title}</h1>
          </div>
          <button
            className="wb-button"
            onClick={() => void handleCreate()}
            type="button"
            disabled={isCreating}
          >
            {isCreating ? uiCopy.cardLibrary.creating : createLabel}
          </button>
        </div>

        {statusMessage ? <p className="wb-empty">{statusMessage}</p> : null}
        {errorMessage ? (
          <p className="wb-empty" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {visibleCards.length > 0 ? (
          <div className="wb-list__actions">
            <label>
              <input
                type="checkbox"
                aria-label={uiCopy.cardLibrary.selectAll}
                checked={isAllVisibleSelected}
                onChange={(event) => toggleSelectAll(event.target.checked)}
              />
              {uiCopy.cardLibrary.selectAll}
            </label>
            <button
              className="wb-button wb-button--danger wb-button--compact"
              type="button"
              disabled={selectedVisibleIds.length === 0 || isDeleting}
              onClick={() => {
                clearFeedback();
                setIsDeleteConfirmVisible(true);
              }}
            >
              {uiCopy.cardLibrary.deleteSelected}
            </button>
          </div>
        ) : null}

        {isDeleteConfirmVisible && selectedVisibleIds.length > 0 ? (
          <div className="wb-list__actions">
            <span>
              {uiCopy.cardLibrary.confirmDeletePrefix}
              {selectedVisibleIds.length}
              {uiCopy.cardLibrary.confirmDeleteSuffix}
            </span>
            <button
              className="wb-button wb-button--danger"
              type="button"
              disabled={isDeleting}
              onClick={() => void confirmDeleteSelection()}
            >
              {isDeleting ? uiCopy.cardLibrary.deleting : uiCopy.cardLibrary.confirmDelete}
            </button>
            <button
              className="wb-button"
              type="button"
              disabled={isDeleting}
              onClick={() => setIsDeleteConfirmVisible(false)}
            >
              {uiCopy.cardLibrary.cancel}
            </button>
          </div>
        ) : null}

        <ul className="wb-list">
          {visibleCards.length === 0 ? (
            <li>{emptyCopy}</li>
          ) : (
            visibleCards.map((card) => (
              <li key={card.id}>
                <label>
                  <input
                    type="checkbox"
                    aria-label={`${uiCopy.cardLibrary.selectCard} ${card.title}`}
                    checked={selectedVisibleIds.includes(card.id)}
                    onChange={(event) => toggleSelection(card.id, event.target.checked)}
                  />
                </label>
                <Link to={`/worlds/${worldId}/cards/${card.id}`}>{card.title}</Link>
                <span>{card.summary || uiCopy.cardLibrary.noSummary}</span>
                <div className="wb-list__actions">
                  <Link to={`/worlds/${worldId}/cards/${card.id}`}>
                    {uiCopy.cardLibrary.edit}
                  </Link>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>
    </WorkbenchShell>
  );
}
