import { Link } from "react-router-dom";

export function CollectionRail({
  projectId,
  collections
}: {
  projectId: string;
  collections: Array<{ id: string; label: string; count: number }>;
}) {
  return (
    <section className="home-card">
      <h2>Collections</h2>
      {collections.length > 0 ? (
        <ul className="collection-rail">
          {collections.map((collection) => (
            <li key={collection.id}>
              <Link to={`/projects/${projectId}/collections/${collection.id}`}>
                {collection.label} ({collection.count})
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="home-card__empty">No collections yet. Create the first page to begin.</p>
      )}
    </section>
  );
}
