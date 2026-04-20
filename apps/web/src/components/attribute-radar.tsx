import type { CharacterProfileRecord } from "../lib/api-client";

const ATTRIBUTE_LABELS = [
  ["strength", "\u529b\u91cf"],
  ["constitution", "\u4f53\u8d28"],
  ["technique", "\u6280\u5de7"],
  ["intelligence", "\u667a\u529b"],
  ["faith", "\u4fe1\u5ff5"],
  ["charisma", "\u9b45\u529b"]
] as const satisfies ReadonlyArray<
  [keyof CharacterProfileRecord["attributes"], string]
>;

const RADAR_CENTER = 50;
const RADAR_RADIUS = 38;
const RADAR_MAX = 10;

function clampAttributeValue(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(RADAR_MAX, Math.max(0, value));
}

function getRadarPoint(index: number, value: number) {
  const angle = (Math.PI * 2 * index) / ATTRIBUTE_LABELS.length - Math.PI / 2;
  const radius = (clampAttributeValue(value) / RADAR_MAX) * RADAR_RADIUS;

  return [
    RADAR_CENTER + Math.cos(angle) * radius,
    RADAR_CENTER + Math.sin(angle) * radius
  ];
}

export function AttributeRadar({
  attributes,
  onChange
}: {
  attributes: CharacterProfileRecord["attributes"];
  onChange(attributes: CharacterProfileRecord["attributes"]): void;
}) {
  const radarPoints = ATTRIBUTE_LABELS.map(([key], index) =>
    getRadarPoint(index, attributes[key]).join(",")
  ).join(" ");

  return (
    <div className="attribute-radar" data-testid="attribute-radar">
      <svg
        aria-hidden="true"
        className="attribute-radar__chart"
        focusable="false"
        viewBox="0 0 100 100"
      >
        {[25, 50, 75, 100].map((percent) => (
          <circle
            className="attribute-radar__ring"
            cx={RADAR_CENTER}
            cy={RADAR_CENTER}
            key={percent}
            r={(percent / RADAR_MAX) * RADAR_RADIUS}
          />
        ))}
        {ATTRIBUTE_LABELS.map(([, label], index) => {
          const [x, y] = getRadarPoint(index, RADAR_MAX);

          return (
            <line
              className="attribute-radar__axis"
              key={label}
              x1={RADAR_CENTER}
              x2={x}
              y1={RADAR_CENTER}
              y2={y}
            />
          );
        })}
        <polygon className="attribute-radar__shape" points={radarPoints} />
      </svg>
      <div className="attribute-radar__grid">
        {ATTRIBUTE_LABELS.map(([key, label]) => (
          <label className="wb-field" key={key}>
            <span>{label}</span>
            <input
              max={RADAR_MAX}
              min={0}
              type="number"
              value={attributes[key]}
              onChange={(event) =>
                onChange({
                  ...attributes,
                  [key]: clampAttributeValue(event.target.valueAsNumber)
                })
              }
            />
          </label>
        ))}
      </div>
    </div>
  );
}
