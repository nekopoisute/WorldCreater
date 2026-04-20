import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ApiClient, WorldSummary } from "../lib/api-client";
import { openLabel, uiCopy } from "../lib/ui-copy";

export function WorldListPage({
  api
}: {
  api: Pick<ApiClient, "listWorlds" | "createWorld" | "deleteWorld">;
}) {
  const [worlds, setWorlds] = useState<WorldSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);
  const [form, setForm] = useState({
    title: "",
    summary: "",
    default_language: "zh-CN"
  });

  useEffect(() => {
    api.listWorlds().then(setWorlds);
  }, [api]);

  const worldIds = worlds.map((world) => world.id);
  const selectedVisibleIds = selectedIds.filter((id) => worldIds.includes(id));
  const isAllVisibleSelected = worlds.length > 0 && selectedVisibleIds.length === worlds.length;

  function clearFeedback() {
    setStatusMessage("");
    setErrorMessage("");
  }

  async function handleCreate() {
    clearFeedback();
    setIsDeleteConfirmVisible(false);
    setIsCreating(true);

    try {
      const created = await api.createWorld(form);
      setWorlds((current) => [created, ...current]);
      setForm({
        title: "",
        summary: "",
        default_language: "zh-CN"
      });
      setStatusMessage(
        `${uiCopy.worldList.createdPrefix}${created.title}${uiCopy.worldList.createdSuffix}`
      );
    } catch {
      setErrorMessage(uiCopy.worldList.createFailed);
    } finally {
      setIsCreating(false);
    }
  }

  function toggleSelection(worldId: string, checked: boolean) {
    setSelectedIds((current) => {
      if (checked) {
        return current.includes(worldId) ? current : [...current, worldId];
      }

      return current.filter((entry) => entry !== worldId);
    });
  }

  function toggleSelectAll(checked: boolean) {
    if (checked) {
      setSelectedIds(worldIds);
      return;
    }

    setSelectedIds([]);
  }

  async function confirmDeleteSelection() {
    if (selectedVisibleIds.length === 0) {
      return;
    }

    clearFeedback();
    setIsDeleting(true);

    try {
      await Promise.all(selectedVisibleIds.map((worldId) => api.deleteWorld(worldId)));
      setWorlds((current) => current.filter((world) => !selectedVisibleIds.includes(world.id)));
      setSelectedIds([]);
      setIsDeleteConfirmVisible(false);
      setStatusMessage(
        `${uiCopy.worldList.deletedPrefix}${selectedVisibleIds.length}${uiCopy.worldList.deletedSuffix}`
      );
    } catch {
      setErrorMessage(uiCopy.worldList.deleteFailed);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <main className="landing-page">
      <section className="landing-hero">
        <p className="wb-kicker">{uiCopy.worldList.kicker}</p>
        <h1>{uiCopy.worldList.heading}</h1>
        <p className="wb-lead">{uiCopy.worldList.lead}</p>
      </section>

      <section className="landing-grid">
        <section className="wb-card">
          <p className="wb-kicker">{uiCopy.worldList.createEyebrow}</p>
          <h2>{uiCopy.worldList.createHeading}</h2>
          <div className="workspace-form">
            <label className="wb-field">
              <span>{uiCopy.fields.worldTitle}</span>
              <input
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
              />
            </label>
            <label className="wb-field">
              <span>{uiCopy.fields.summary}</span>
              <textarea
                rows={5}
                value={form.summary}
                onChange={(event) =>
                  setForm((current) => ({ ...current, summary: event.target.value }))
                }
              />
            </label>
          </div>
          <button
            className="wb-button"
            disabled={isCreating}
            onClick={() => void handleCreate()}
            type="button"
          >
            {isCreating ? uiCopy.worldList.creating : uiCopy.actions.createWorld}
          </button>
        </section>

        <section className="wb-card">
          <div className="wb-section-heading">
            <div>
              <p className="wb-kicker">{uiCopy.worldList.listEyebrow}</p>
              <h2>{uiCopy.worldList.listHeading}</h2>
            </div>
          </div>

          {statusMessage ? <p className="wb-empty">{statusMessage}</p> : null}
          {errorMessage ? (
            <p className="wb-empty" role="alert">
              {errorMessage}
            </p>
          ) : null}

          {worlds.length > 0 ? (
            <div className="wb-list__actions">
              <label>
                <input
                  type="checkbox"
                  aria-label={uiCopy.worldList.selectAll}
                  checked={isAllVisibleSelected}
                  onChange={(event) => toggleSelectAll(event.target.checked)}
                />
                {uiCopy.worldList.selectAll}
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
                {uiCopy.worldList.deleteSelected}
              </button>
            </div>
          ) : null}

          {isDeleteConfirmVisible && selectedVisibleIds.length > 0 ? (
            <div className="wb-list__actions">
              <span>
                {uiCopy.worldList.confirmDeletePrefix}
                {selectedVisibleIds.length}
                {uiCopy.worldList.confirmDeleteSuffix}
              </span>
              <button
                className="wb-button wb-button--danger"
                type="button"
                disabled={isDeleting}
                onClick={() => void confirmDeleteSelection()}
              >
                {isDeleting ? uiCopy.worldList.deleting : uiCopy.worldList.confirmDelete}
              </button>
              <button
                className="wb-button"
                type="button"
                disabled={isDeleting}
                onClick={() => setIsDeleteConfirmVisible(false)}
              >
                {uiCopy.worldList.cancel}
              </button>
            </div>
          ) : null}

          <div className="world-list">
            {worlds.map((world) => (
              <article key={world.id} className="world-list__item">
                <label>
                  <input
                    type="checkbox"
                    aria-label={`${uiCopy.worldList.selectWorld} ${world.title}`}
                    checked={selectedVisibleIds.includes(world.id)}
                    onChange={(event) => toggleSelection(world.id, event.target.checked)}
                  />
                </label>
                <div>
                  <h3>{world.title}</h3>
                  <p>{world.summary}</p>
                </div>
                <Link className="wb-link-button" to={`/worlds/${world.id}`}>
                  {openLabel(world.title)}
                </Link>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
