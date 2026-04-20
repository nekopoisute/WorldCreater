import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type PickerItem = {
  id: string;
  label: string;
  icon: string;        // emoji fallback
  imageUrl?: string;   // optional thumbnail
  category?: string;
};

export function PickerPopup({
  items,
  onSelect,
  onClose,
  placeholder
}: {
  items: PickerItem[];
  onSelect(id: string): void;
  onClose(): void;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const filtered = query
    ? items.filter(
        (item) =>
          item.label.toLowerCase().includes(query.toLowerCase()) ||
          (item.category ?? "").toLowerCase().includes(query.toLowerCase())
      )
    : items;

  return createPortal(
    <div className="picker-popup-overlay" onClick={onClose}>
      <div
        className="picker-popup"
        role="dialog"
        aria-modal="true"
        aria-label="选择"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="picker-popup__header">
          <input
            ref={inputRef}
            className="picker-popup__search"
            placeholder={placeholder ?? "搜索..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className="picker-popup__close"
            type="button"
            aria-label="关闭"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="picker-popup__grid">
          {filtered.map((item) => (
            <button
              key={item.id}
              className="picker-popup__item"
              type="button"
              aria-label={item.label}
              title={item.label + (item.category ? " · " + item.category : "")}
              onClick={() => onSelect(item.id)}
            >
              <div className="picker-popup__item-icon">
                {item.imageUrl ? (
                  <img
                    className="picker-popup__item-img"
                    src={item.imageUrl}
                    alt={item.label}
                  />
                ) : (
                  <span>{item.icon}</span>
                )}
              </div>
              <span className="picker-popup__item-label">{item.label}</span>
            </button>
          ))}
          {filtered.length === 0 ? (
            <p className="picker-popup__empty">{"无匹配结果"}</p>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
