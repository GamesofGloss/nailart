import React, { useEffect, useRef } from "react";

const NUMBERS = "0123456789".split("");

// Each digit is a strip of 0 to 9 that rolls to its place, like a counter
const RollingNumber = ({ value }) => (
  <span className="rolling" role="img" aria-label={value}>
    {value.split("").map((char, i) =>
      /\d/.test(char)
        ? <span key={i} className="digit" aria-hidden="true"><span style={{ "--d": char, "--i": i }}>{NUMBERS.map((n) => <i key={n}>{n}</i>)}</span></span>
        : <span key={i} aria-hidden="true">{char}</span>
    )}
  </span>
);

/** The shop's numbers. A box with no number is hidden from customers; the admin's editor shows it as a gap to fill. */
export const StatsPanel = ({ text, isEditing }) => {
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && entry.target.classList.add("is-seen"), { threshold: 0.35 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const boxes = [
    { value: text.stat1, label: text.stat1Label },
    { value: text.stat2, label: text.stat2Label },
    { value: text.rating, label: text.ratingLabel, isRating: true }
  ].filter((box) => box.value || isEditing);

  return (
    <div ref={ref} className="stats-row">
      {boxes.map(({ value, label, isRating }) => (
        <div key={isRating ? "rating" : label} className={`stat ${value ? "" : "is-empty"}`}>
          <b>{value ? <RollingNumber value={value} /> : "Add a number"}{value && isRating && <small> / 5</small>}</b>
          {value && isRating && <span className="rating-bar"><i style={{ width: `${Math.min(100, (parseFloat(value) || 0) * 20)}%` }} /></span>}
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
};
