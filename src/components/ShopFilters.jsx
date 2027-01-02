import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** Slides up on a phone, in from the side on a laptop. The sets behind it change as she taps. */
export const ShopFilters = ({ filters, picked, count, onToggle, onClear, onClose }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className="shop-filters"
      aria-label="Filters"
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="filters-panel">
        <header>
          <h2>Filters</h2>
          <button type="button" onClick={onClose} aria-label="Close filters"><X /></button>
        </header>
        <div className="filters-body">
          {filters.map(({ id, title, options }) => (
            <div key={id} role="group" aria-label={title}>
              <h3>{title}</h3>
              <div>
                {options.map((option) => {
                  const isOn = Boolean(picked[id]?.includes(option.id));
                  return (
                    <button key={option.id} type="button" aria-pressed={isOn} disabled={!isOn && !option.count} onClick={() => onToggle(id, option.id)}>
                      {option.swatch && <i style={{ background: `linear-gradient(135deg, ${option.swatch.join(", ")})` }} />}
                      {option.label}<small>{option.count}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <footer>
          <button type="button" className="glam-btn is-light" onClick={onClear}>Clear</button>
          <button type="button" className="glam-btn" onClick={onClose}>{count ? `Show ${count} ${count === 1 ? "set" : "sets"}` : "No sets match"}</button>
        </footer>
      </div>
    </dialog>
  );
};
