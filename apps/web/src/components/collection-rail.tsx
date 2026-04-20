import { Link } from "react-router-dom";
import { getCollectionLabel, uiCopy } from "../lib/ui-copy";

export function CollectionRail({
  projectId,
  collections
}: {
  projectId: string;
  collections: Array<{ id: string; label: string; count: number }>;
}) {
  return (
    <section className="home-card">
      <h2>{uiCopy.projectHome.collections}</h2>
      {collections.length > 0 ? (
        <ul className="collection-rail">
          {collections.map((collection) => (
            <li key={collection.id}>
              <Link to={`/projects/${projectId}/collections/${collection.id}`}>
                {getCollectionLabel(collection.label)} ({collection.count})
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="home-card__empty">{uiCopy.projectHome.emptyCollections}</p>
      )}
    </section>
  );
}
