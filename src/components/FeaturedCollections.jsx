import React, { useEffect, useRef } from "react";
import { FEATURED_COLLECTIONS } from "../data/products.js";
import { EditSpot } from "./EditSpot.jsx";
import { Photo } from "./Photo.jsx";

// --p tells each nail how far it is from the middle (-1 = one nail to the left). glam.css turns that into the fan and the moving light.
const SETTLED = 140; // ms without scrolling
const LONGEST_WAIT = 700;

const useNailFan = () => {
  const rowRef = useRef(null);

  useEffect(() => {
    const row = rowRef.current;
    const cards = [...row.children];
    let frame = 0;

    const fan = () => {
      frame = 0;
      const middle = row.scrollLeft + row.clientWidth / 2;
      const step = cards[1].offsetLeft - cards[0].offsetLeft;
      cards.forEach((card) => {
        const p = (card.offsetLeft + card.offsetWidth / 2 - middle) / step;
        card.style.setProperty("--p", Math.max(-3, Math.min(3, p)).toFixed(3));
      });
    };
    const queueFan = () => { frame ||= requestAnimationFrame(fan); };

    // Each nail gets its coat of polish the first time it comes into view. Painting while the page moves makes
    // scrolling stutter, so it starts when the page settles. Scroll straight past and the nails are simply polished.
    let lastScroll = 0;
    let timer = 0;
    let waiting = [];
    const noteScroll = () => { lastScroll = performance.now(); };
    const paint = (since) => {
      const now = performance.now();
      const isMoving = now - lastScroll < SETTLED;
      if (isMoving && now - since < LONGEST_WAIT) {
        timer = setTimeout(paint, 60, since);
        return;
      }
      timer = 0;
      waiting.forEach((card, i) => {
        card.style.setProperty("--wait", `${i * 180}ms`);
        card.classList.add("is-painted", ...(isMoving ? ["is-quick"] : []));
      });
      waiting = [];
    };
    const painter = new IntersectionObserver((entries) => {
      const seen = entries.filter((e) => e.isIntersecting).map((e) => e.target);
      if (!seen.length) return;
      seen.forEach((card) => painter.unobserve(card));
      waiting.push(...seen);
      if (!timer) paint(performance.now());
    }, { threshold: 0.3 });
    window.addEventListener("scroll", noteScroll, { passive: true });

    // Start on the second nail, so there is one to swipe to on both sides
    row.scrollLeft = cards[1].offsetLeft + cards[1].offsetWidth / 2 - row.clientWidth / 2;
    fan();
    cards.forEach((card) => painter.observe(card));
    row.addEventListener("scroll", queueFan, { passive: true });
    const resizer = new ResizeObserver(queueFan);
    resizer.observe(row);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("scroll", noteScroll);
      painter.disconnect();
      resizer.disconnect();
      row.removeEventListener("scroll", queueFan);
    };
  }, []);

  return rowRef;
};

export const FeaturedCollections = ({ onSelectCollection, onOpenCustomOrder, collectionCovers = {}, onEdit }) => {
  const rowRef = useNailFan();

  return (
    <section className="glam-section collections">
      <div className="container-custom glam-head">
        <h2>Pick your vibe</h2>
        <p>Seven moods, all made by hand.</p>
      </div>

      <div className="nail-row" ref={rowRef}>
        {FEATURED_COLLECTIONS.map((item) => (
          <div
            key={item.id}
            className="nail-card"
            onClick={() => (item.id === "custom" ? onOpenCustomOrder?.() : onSelectCollection?.(item.filterTag))}
          >
            <div data-edit={item.id} className="nail-photo">
              <Photo src={collectionCovers?.[item.id] || item.image} alt="" loading="lazy" />
              <EditSpot id={item.id} name={item.title} label="Change" kind="is-nail" onEdit={onEdit} />
            </div>
            <button type="button">{item.title}</button>
            <small>{item.tagline}</small>
          </div>
        ))}
      </div>
    </section>
  );
};
