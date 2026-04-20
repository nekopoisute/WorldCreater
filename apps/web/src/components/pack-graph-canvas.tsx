import type { PackGraphRecord } from "../lib/api-client";
import { PackGraphNodeRenderer } from "./pack-graph-node-renderer";

function getNodeCenter(graph: PackGraphRecord, nodeId: string): { x: number; y: number } | null {
  const node = graph.nodes.find((entry) => entry.id === nodeId);

  if (!node) {
    return null;
  }

  return {
    x: node.position.x + 90,
    y: node.position.y + 34
  };
}

export function PackGraphCanvas({
  graph,
  selectedNodeId,
  onSelectNode
}: {
  graph: PackGraphRecord;
  selectedNodeId: string | null;
  onSelectNode(nodeId: string): void;
}) {
  return (
    <section className="wb-card pack-graph-canvas">
      <div className="wb-section-heading">
        <div>
          <p className="wb-kicker">图板</p>
          <h2>剧情图板</h2>
        </div>
      </div>
      <div className="pack-graph-board">
        <svg className="pack-graph-edges" viewBox="0 0 1280 720" preserveAspectRatio="none">
          {graph.edges.map((edge) => {
            const from = getNodeCenter(graph, edge.from);
            const to = getNodeCenter(graph, edge.to);

            if (!from || !to) {
              return null;
            }

            return (
              <line
                key={edge.id}
                className={`pack-graph-edge is-${edge.validation_state}`}
                x1={from.x}
                x2={to.x}
                y1={from.y}
                y2={to.y}
              />
            );
          })}
        </svg>
        {graph.nodes.map((node) => (
          <PackGraphNodeRenderer
            key={node.id}
            node={node}
            selected={selectedNodeId === node.id}
            onSelect={onSelectNode}
          />
        ))}
      </div>
    </section>
  );
}
