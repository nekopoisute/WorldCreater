import type { PackGraphNodeRecord } from "../lib/api-client";
import { getNodeButtonLabel, getNodeKindLabel } from "../lib/pack-graph-model";

export function PackGraphNodeRenderer({
  node,
  selected,
  onSelect
}: {
  node: PackGraphNodeRecord;
  selected: boolean;
  onSelect(nodeId: string): void;
}) {
  return (
    <button
      className={`pack-graph-node${selected ? " is-selected" : ""}`}
      onClick={() => onSelect(node.id)}
      style={{
        left: `${node.position.x}px`,
        top: `${node.position.y}px`
      }}
      type="button"
    >
      <strong>{getNodeButtonLabel(node)}</strong>
      <span>{getNodeKindLabel(node)}</span>
    </button>
  );
}
