import type { GenerationTaskRecord } from "../lib/api-client";
import { useAsyncAction } from "../lib/use-async-action";

type DraftSection = {
  key?: string;
  title?: string;
  content: string;
};

function getSections(draft: GenerationTaskRecord | null): DraftSection[] {
  const raw = draft?.suggestion_draft.sections;
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw.filter((item): item is DraftSection => {
    return (
      typeof item === "object" &&
      item !== null &&
      "content" in item &&
      typeof item.content === "string"
    );
  });
}

export function SuggestionDraftPanel({
  draft,
  onRun,
  onAdoptSummary
}: {
  draft: GenerationTaskRecord | null;
  onRun(): Promise<void>;
  onAdoptSummary?(summary: string): Promise<void>;
}) {
  const sections = getSections(draft);
  const summarySection = sections.find((section) => section.key === "summary") ?? sections[0] ?? null;
  const [run, isRunning] = useAsyncAction(onRun);

  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">建议稿</p>
          <h2>技能输出不会自动写回原卡</h2>
        </div>
        <button className="wb-button" disabled={isRunning} onClick={() => run()} type="button">
          {isRunning ? "生成中..." : "运行技能"}
        </button>
      </div>
      {sections.length === 0 ? <p className="wb-empty">先运行一个技能，生成建议稿。</p> : null}
      <ul className="wb-list">
        {sections.map((section, index) => (
          <li key={`${section.key ?? section.title ?? "section"}-${index}`}>
            <strong>{section.title ?? section.key ?? `Section ${index + 1}`}</strong>
            <span>{section.content}</span>
          </li>
        ))}
      </ul>
      {summarySection && onAdoptSummary ? (
        <button
          className="wb-button"
          onClick={() => void onAdoptSummary(summarySection.content)}
          type="button"
        >
          Adopt Summary
        </button>
      ) : null}
    </section>
  );
}
