import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { WorkbenchShell } from "../components/workbench-shell";
import type { ApiClient, GenerationTaskRecord } from "../lib/api-client";

function getSections(task: GenerationTaskRecord) {
  const raw = task.suggestion_draft.sections;
  return Array.isArray(raw) ? raw : [];
}

export function GenerationRecordsPage({
  api
}: {
  api: Pick<ApiClient, "listGenerations">;
}) {
  const { worldId = "" } = useParams();
  const [records, setRecords] = useState<GenerationTaskRecord[]>([]);

  useEffect(() => {
    void api.listGenerations(worldId).then(setRecords);
  }, [api, worldId]);

  return (
    <WorkbenchShell title="Generation Records" worldId={worldId} section="generations">
      <section className="wb-card">
        <p className="wb-kicker">生成记录</p>
        <h1>所有建议稿都在这里回看</h1>
        <ul className="wb-list">
          {records.map((record) => (
            <li key={record.id}>
              <strong>{record.skill_id}</strong>
              {getSections(record).map((section, index) => (
                <span key={`${record.id}-${index}`}>
                  {typeof section === "object" && section !== null && "title" in section
                    ? String(section.title)
                    : `Section ${index + 1}`}
                </span>
              ))}
            </li>
          ))}
        </ul>
      </section>
    </WorkbenchShell>
  );
}
