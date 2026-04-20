import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { WorkbenchShell } from "../components/workbench-shell";
import type {
  ApiClient,
  TimelineEntryRecord,
  WorldCardRecord
} from "../lib/api-client";

const EMPTY_TIMELINE: Omit<TimelineEntryRecord, "updated_at"> = {
  id: "",
  title: "",
  summary: "",
  order: 0
};

export function TimelineLibraryPage({
  api
}: {
  api: Pick<ApiClient, "listTimelines" | "saveTimeline" | "listCards">;
}) {
  const { worldId = "" } = useParams();
  const [timelines, setTimelines] = useState<TimelineEntryRecord[]>([]);
  const [events, setEvents] = useState<WorldCardRecord[]>([]);
  const [draft, setDraft] = useState(EMPTY_TIMELINE);

  useEffect(() => {
    void api.listTimelines(worldId).then(setTimelines);
    void api
      .listCards(worldId)
      .then((cards) => setEvents(cards.filter((card) => card.type === "event")));
  }, [api, worldId]);

  return (
    <WorkbenchShell title="时间线与事件" worldId={worldId} section="timeline">
      <div className="workbench-stack">
        <section className="wb-card">
          <div className="wb-section-heading">
            <div>
              <p className="wb-kicker">时间线</p>
              <h2>时间线与事件</h2>
            </div>
          </div>
          <form
            className="wb-form"
            onSubmit={(event) => {
              event.preventDefault();

              if (!draft.id.trim() || !draft.title.trim()) {
                return;
              }

              void api.saveTimeline(worldId, draft).then((saved) => {
                setTimelines((current) => {
                  const rest = current.filter((entry) => entry.id !== saved.id);
                  return [...rest, saved].sort(
                    (left, right) => left.order - right.order || left.id.localeCompare(right.id)
                  );
                });
                setDraft(EMPTY_TIMELINE);
              });
            }}
          >
            <label className="wb-field">
              <span>编号</span>
              <input
                value={draft.id}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, id: event.target.value }))
                }
              />
            </label>
            <label className="wb-field">
              <span>标题</span>
              <input
                value={draft.title}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, title: event.target.value }))
                }
              />
            </label>
            <label className="wb-field">
              <span>摘要</span>
              <textarea
                value={draft.summary}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, summary: event.target.value }))
                }
              />
            </label>
            <label className="wb-field">
              <span>排序</span>
              <input
                type="number"
                value={draft.order}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    order: Number(event.target.value) || 0
                  }))
                }
              />
            </label>
            <button className="wb-button" type="submit">
              保存时间线
            </button>
          </form>
        </section>
        <section className="wb-card">
          <h2>时间线</h2>
          <ul className="wb-list">
            {timelines.map((timeline) => (
              <li key={timeline.id}>
                <button
                  className="wb-button wb-button--ghost"
                  onClick={() =>
                    setDraft({
                      id: timeline.id,
                      title: timeline.title,
                      summary: timeline.summary,
                      order: timeline.order
                    })
                  }
                  type="button"
                >
                  {`编辑 ${timeline.title}`}
                </button>
                <strong>{timeline.title}</strong>
                <span>{timeline.summary}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="wb-card">
          <h2>事件</h2>
          <ul className="wb-list">
            {events.map((event) => (
              <li key={event.id}>
                <strong>{event.title}</strong>
                <span>{event.summary}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </WorkbenchShell>
  );
}
