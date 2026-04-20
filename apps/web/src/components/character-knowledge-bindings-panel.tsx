import type { CharacterProfileRecord, WorldCardRecord } from "../lib/api-client";

const KNOWLEDGE_SCOPE_OPTIONS: CharacterProfileRecord["knowledge_bindings"][number]["scope"][] = [
  "identity",
  "worldview",
  "common-sense",
  "specialized"
];

const KNOWLEDGE_SCOPE_LABELS: Record<
  CharacterProfileRecord["knowledge_bindings"][number]["scope"],
  string
> = {
  identity: "Identity",
  worldview: "Worldview",
  "common-sense": "Common Sense",
  specialized: "Specialized"
};

export function CharacterKnowledgeBindingsPanel({
  bindings,
  cards,
  onChange
}: {
  bindings: CharacterProfileRecord["knowledge_bindings"];
  cards: WorldCardRecord[];
  onChange(bindings: CharacterProfileRecord["knowledge_bindings"]): void;
}) {
  const availableCards = cards.filter((card) => card.type !== "character" && card.type !== "item");

  function handleAdd() {
    onChange([
      ...bindings,
      {
        card_id: availableCards[0]?.id ?? "",
        scope: "worldview",
        label: "",
        note: ""
      }
    ]);
  }

  function handleUpdate(
    index: number,
    next: CharacterProfileRecord["knowledge_bindings"][number]
  ) {
    onChange(bindings.map((row, rowIndex) => (rowIndex === index ? next : row)));
  }

  function handleRemove(index: number) {
    onChange(bindings.filter((_, rowIndex) => rowIndex !== index));
  }

  function resolveCardLabel(cardId: string): string {
    const card = availableCards.find((entry) => entry.id === cardId);

    if (!card) {
      return `Missing card (${cardId})`;
    }

    return `${card.title} (${card.type})`;
  }

  return (
    <section className="character-subsection">
      <div className="character-subsection__header">
        <h2>Knowledge Bindings</h2>
        <button className="wb-button wb-button--compact" type="button" onClick={handleAdd}>
          Add knowledge binding
        </button>
      </div>
      <p className="wb-hint">
        Bind world cards that shape this character&apos;s identity, common sense, and judgment.
      </p>
      <ul className="wb-list">
        {bindings.length === 0 ? (
          <li>No bound knowledge yet.</li>
        ) : (
          bindings.map((binding, index) => (
            <li
              key={`${binding.card_id || "knowledge"}-${index}`}
              className="relationship-row"
            >
              <label className="wb-field">
                <span>Knowledge card</span>
                <select
                  aria-label="Knowledge card"
                  value={binding.card_id}
                  onChange={(event) =>
                    handleUpdate(index, { ...binding, card_id: event.target.value })
                  }
                >
                  <option value="">Select a card</option>
                  {availableCards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {resolveCardLabel(card.id)}
                    </option>
                  ))}
                  {!availableCards.some((card) => card.id === binding.card_id) &&
                  binding.card_id ? (
                    <option value={binding.card_id}>{resolveCardLabel(binding.card_id)}</option>
                  ) : null}
                </select>
              </label>
              <label className="wb-field">
                <span>Scope</span>
                <select
                  aria-label="Scope"
                  value={binding.scope}
                  onChange={(event) =>
                    handleUpdate(index, {
                      ...binding,
                      scope:
                        event.target.value as CharacterProfileRecord["knowledge_bindings"][number]["scope"]
                    })
                  }
                >
                  {KNOWLEDGE_SCOPE_OPTIONS.map((scope) => (
                    <option key={scope} value={scope}>
                      {KNOWLEDGE_SCOPE_LABELS[scope]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="wb-field">
                <span>Binding label</span>
                <input
                  aria-label="Binding label"
                  value={binding.label}
                  onChange={(event) =>
                    handleUpdate(index, { ...binding, label: event.target.value })
                  }
                  placeholder="Optional role or identity note"
                />
              </label>
              <label className="wb-field">
                <span>Usage note</span>
                <textarea
                  aria-label="Usage note"
                  rows={2}
                  value={binding.note}
                  onChange={(event) =>
                    handleUpdate(index, { ...binding, note: event.target.value })
                  }
                  placeholder="How this knowledge should affect the character's judgment"
                />
              </label>
              <button
                className="wb-button wb-button--ghost wb-button--compact"
                type="button"
                onClick={() => handleRemove(index)}
              >
                Remove
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
}
