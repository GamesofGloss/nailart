import { useEffect } from "react";

const clamp = (n) => Math.min(1, Math.max(0, n));
const headerHeight = () => document.querySelector("header")?.offsetHeight || 0;
// How far a part has been scrolled, from 0 to 1
const PROGRESS = {
  pinned: (rect, screen, header) => clamp((header - rect.top) / (rect.height - screen)),
  entering: (rect, screen) => clamp((screen * 0.88 - rect.top) / (screen * 0.42 + rect.height * 0.5))
};

/** Sets --t on every [data-scroll] part directly inside ref as the page moves, so CSS can draw each step */
export const useScrollStory = (ref, isStill) => {
  useEffect(() => {
    const root = ref.current;
    const parts = [...root.querySelectorAll(":scope > [data-scroll]")];
    if (isStill) {
      parts.forEach((part) => part.style.setProperty("--t", 1));
      return undefined;
    }
    let frame = 0;
    let header = 0;
    let shown = [];
    const draw = () => {
      frame = 0;
      const screen = window.innerHeight;
      const steps = parts.map((part) => {
        const rect = part.getBoundingClientRect();
        return PROGRESS[part.dataset.scroll](rect, screen, header).toFixed(4);
      });
      // Written after all the measuring, and only when changed, so each frame is laid out once
      parts.forEach((part, i) => {
        if (steps[i] !== shown[i]) part.style.setProperty("--t", steps[i]);
      });
      shown = steps;
    };
    const ask = () => { frame ||= requestAnimationFrame(draw); };
    const measure = () => {
      header = headerHeight();
      root.style.setProperty("--header", `${header}px`);
      ask();
    };
    measure();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", measure);
    };
  }, [ref, isStill]);
};
