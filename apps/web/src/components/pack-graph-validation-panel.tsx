import type { PackGraphRecord } from "../lib/api-client";
import { summarizeOutput } from "../lib/pack-graph-model";

export function PackGraphValidationPanel({
  graph
}: {
  graph: PackGraphRecord;
}) {
  const counts = summarizeOutput(graph, graph.output_node_id);
  const messages: string[] = [];

  if (counts.characters === 0) {
    messages.push("至少需要 1 个人物节点。");
  }

  if (counts.regions === 0) {
    messages.push("至少需要 1 个地区或地图节点。");
  }

  if (counts.timelines === 0 && counts.events === 0) {
    messages.push("至少需要 1 条时间线或 1 个事件节点。");
  }

  return (
    <section className="wb-card">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">校验</p>
          <h2>输出校验</h2>
        </div>
      </div>
      <ul className="wb-list">
        <li>
          <strong>人物节点</strong>
          <span>{counts.characters}</span>
        </li>
        <li>
          <strong>地区 / 地图</strong>
          <span>{counts.regions}</span>
        </li>
        <li>
          <strong>时间线</strong>
          <span>{counts.timelines}</span>
        </li>
        <li>
          <strong>事件</strong>
          <span>{counts.events}</span>
        </li>
        <li>
          <strong>势力 / 组织</strong>
          <span>{counts.factions}</span>
        </li>
        <li>
          <strong>AI 技能</strong>
          <span>{counts.aiSkills}</span>
        </li>
      </ul>
      {messages.length === 0 ? <p className="wb-empty">当前图板可以执行。</p> : null}
      {messages.map((message) => (
        <p key={message} className="wb-empty">
          {message}
        </p>
      ))}
    </section>
  );
}
