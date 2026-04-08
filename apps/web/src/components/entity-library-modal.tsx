import type { PropsWithChildren } from "react";

export function EntityLibraryModal({
  title,
  onClose,
  children
}: PropsWithChildren<{ title: string; onClose(): void }>) {
  return (
    <div className="entity-library-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="entity-library-modal__backdrop" onClick={onClose} />
      <section className="entity-library-modal__panel">
        <div className="wb-section-heading">
          <h2>{title}</h2>
          <button className="wb-button" onClick={onClose} type="button">
            Close
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
