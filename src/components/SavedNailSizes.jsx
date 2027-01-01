import { useState } from "react";
import { formatWidths } from "../utils/orderDetails.js";

const fingers = ["Thumb", "Index", "Middle", "Ring", "Pinky"];

export function SavedNailSizes({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(Array(10).fill(""));
  const [error, setError] = useState("");

  const edit = () => {
    setDraft(value?.map(String) || Array(10).fill(""));
    setError("");
    setOpen(true);
  };
  const save = () => {
    const widths = draft.map(Number);
    if (!widths.every((mm) => mm >= 3 && mm <= 35)) {
      setError("Enter a width from 3 to 35 mm for each nail.");
      return;
    }
    onChange(widths);
    setOpen(false);
  };

  return (
    <section className="order-sizes">
      <p>{value ? formatWidths(value) : "Save your nail widths for future orders on this device."}</p>
      <button type="button" className="order-link" onClick={edit}>{value ? "Edit saved widths" : "Enter nail widths"}</button>
      {value && <button type="button" className="order-link" onClick={() => { onChange(null); setOpen(false); }}>Remove saved widths</button>}
      {open && (
        <div className="order-widths">
          {["Left", "Right"].map((hand, handIndex) => (
            <fieldset key={hand}>
              <legend>{hand} hand (mm)</legend>
              {fingers.map((finger, index) => {
                const position = handIndex * 5 + index;
                return <label key={finger}>{finger}<input type="number" min="3" max="35" step="0.1" value={draft[position]}
                  onChange={(event) => setDraft(draft.map((mm, i) => i === position ? event.target.value : mm))} /></label>;
              })}
            </fieldset>
          ))}
          <button type="button" className="order-link" onClick={save}>Save widths</button>
          <button type="button" className="order-link" onClick={() => setOpen(false)}>Cancel</button>
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

