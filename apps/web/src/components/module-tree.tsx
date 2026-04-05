export function ModuleTree({
  modules,
  selectedId,
  onSelect
}: {
  modules: Array<{ id: string; title: string; type: string }>;
  selectedId: string | null;
  onSelect(id: string): void;
}) {
  return (
    <aside>
      <h2>Modules</h2>
      <ul>
        {modules.map((module) => (
          <li key={module.id}>
            <button
              type="button"
              aria-pressed={selectedId === module.id}
              onClick={() => onSelect(module.id)}
            >
              {module.title}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
