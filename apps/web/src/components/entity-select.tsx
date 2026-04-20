import type { EntityIndexEntryRecord } from "../lib/api-client";
import { EntityAvatar } from "./entity-avatar";

export function EntitySelect({
  entities,
  value,
  onChange,
  label,
  placeholder = "选择实体"
}: {
  entities: EntityIndexEntryRecord[];
  value: string;
  onChange(value: string): void;
  label: string;
  placeholder?: string;
}) {
  const selectedEntity = entities.find((entity) => entity.id === value);

  return (
    <div className="wb-field">
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {entities.map((entity) => (
          <option key={entity.id} value={entity.id}>
            {entity.name}
          </option>
        ))}
      </select>
      {selectedEntity ? (
        <div className="entity-select__preview">
          <EntityAvatar
            name={selectedEntity.name}
            imageUrl={selectedEntity.image_url}
            size="sm"
          />
          <div className="entity-select__preview-copy">
            <strong>{selectedEntity.name}</strong>
            <span>{selectedEntity.summary || selectedEntity.kind}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
