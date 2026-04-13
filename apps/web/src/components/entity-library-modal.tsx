import { useEffect, useRef } from "react";
import type { KeyboardEvent, PropsWithChildren } from "react";

export function EntityLibraryModal({
  title,
  onClose,
  children
}: PropsWithChildren<{ title: string; onClose(): void }>) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const priorFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    priorFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTarget = () => {
      const panel = panelRef.current;
      if (!panel) {
        return;
      }

      const focusables = panel.querySelectorAll<HTMLElement>(
        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'
      );

      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        panel.focus();
      }
    };

    const frame = window.requestAnimationFrame(focusTarget);

    return () => {
      window.cancelAnimationFrame(frame);
      priorFocusRef.current?.focus();
    };
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    const focusables = Array.from(
      panel.querySelectorAll<HTMLElement>(
        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hasAttribute("disabled") && element.tabIndex !== -1);

    if (focusables.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
      return;
    }

    if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="entity-library-modal"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onKeyDown={handleKeyDown}
    >
      <div className="entity-library-modal__backdrop" onClick={onClose} />
      <section className="entity-library-modal__panel" ref={panelRef} tabIndex={-1}>
        <div className="wb-section-heading">
          <h2>{title}</h2>
          <button className="wb-button" onClick={onClose} type="button">
            关闭
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
