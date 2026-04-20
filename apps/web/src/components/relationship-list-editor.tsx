import type { CharacterProfileRecord, EntityIndexEntryRecord } from "../lib/api-client";
import { EntityAvatar } from "./entity-avatar";

const PRESET_RELATION_TYPES = [
  "家人",
  "朋友",
  "敌人",
  "盟友",
  "导师",
  "下属",
  "恋人",
  "竞争者",
  "其他"
];

export function RelationshipListEditor({
  relationships,
  entityOptions,
  onChange
}: {
  relationships: CharacterProfileRecord["relationships"];
  entityOptions: EntityIndexEntryRecord[];
  onChange(relationships: CharacterProfileRecord["relationships"]): void;
}) {
  function handleAdd() {
    onChange([
      ...relationships,
      {
        target_entity_id: entityOptions[0]?.id ?? "",
        relation_type: "朋友",
        attitude: "",
        description: ""
      }
    ]);
  }

  function handleUpdate(
    index: number,
    next: CharacterProfileRecord["relationships"][number]
  ) {
    onChange(relationships.map((row, rowIndex) => (rowIndex === index ? next : row)));
  }

  function handleRemove(index: number) {
    onChange(relationships.filter((_, rowIndex) => rowIndex !== index));
  }

  return (
    <section className="character-subsection">
      <div className="character-subsection__header">
        <h2>羁绊</h2>
        <button className="wb-button wb-button--compact" type="button" onClick={handleAdd}>
          添加羁绊
        </button>
      </div>
      <p className="wb-hint">建议具体描述互动方式、立场和主要冲突。</p>
      <ul className="wb-list">
        {relationships.length === 0 ? (
          <li>尚未添加羁绊。</li>
        ) : (
          relationships.map((row, index) => {
            const extraType =
              !PRESET_RELATION_TYPES.includes(row.relation_type) && row.relation_type
                ? row.relation_type
                : null;
            const relatedEntity =
              entityOptions.find((entity) => entity.id === row.target_entity_id) ?? null;

            return (
              <li key={`${row.target_entity_id}-${index}`} className="relationship-row">
                <label className="wb-field">
                  <span>羁绊类型</span>
                  <select
                    value={row.relation_type}
                    onChange={(event) =>
                      handleUpdate(index, { ...row, relation_type: event.target.value })
                    }
                  >
                    {PRESET_RELATION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                    {extraType ? <option value={extraType}>{extraType}</option> : null}
                  </select>
                </label>

                <label className="wb-field">
                  <span>关联对象</span>
                  <select
                    value={row.target_entity_id}
                    onChange={(event) =>
                      handleUpdate(index, { ...row, target_entity_id: event.target.value })
                    }
                  >
                    <option value="">请选择</option>
                    {entityOptions.map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name}
                      </option>
                    ))}
                  </select>
                </label>

                {relatedEntity ? (
                  <div className="entity-select__preview">
                    <EntityAvatar
                      name={relatedEntity.name}
                      imageUrl={relatedEntity.image_url}
                      size="sm"
                    />
                    <div className="entity-select__preview-copy">
                      <strong>{relatedEntity.name}</strong>
                      <span>{relatedEntity.summary || relatedEntity.kind}</span>
                    </div>
                  </div>
                ) : null}

                <label className="wb-field">
                  <span>羁绊描述</span>
                  <textarea
                    rows={2}
                    value={row.description}
                    onChange={(event) =>
                      handleUpdate(index, { ...row, description: event.target.value })
                    }
                    placeholder="描述这段羁绊的互动、历史或冲突"
                  />
                </label>

                <button
                  className="wb-button wb-button--ghost wb-button--compact"
                  type="button"
                  onClick={() => handleRemove(index)}
                >
                  解除
                </button>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}
