import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, Brush, Plus, Sparkles } from "lucide-react";
import { CustomerReviews } from "./CustomerReviews.jsx";
import { EditSpot } from "./EditSpot.jsx";
import { aboutFaqs, aboutText } from "../data/aboutContent.js";
import "../about.css";

const photo = (name) => `/images/about/${name}.webp`;
const SIDE_NAILS = ["velvetnoir", "lilac", "chrome", "cherry"];

const clamp = (n) => Math.min(1, Math.max(0, n));
const headerHeight = () => document.querySelector("header")?.offsetHeight || 0;
// How far a part has been scrolled, from 0 to 1
const PROGRESS = {
  pinned: (rect, screen, header) => clamp((header - rect.top) / (rect.height - screen)),
  entering: (rect, screen) => clamp((screen * 0.88 - rect.top) / (screen * 0.42 + rect.height * 0.5))
};

/** Sets --t on every [data-scroll] part as the page moves, so CSS can draw each step */
const useScrollStory = (ref, isStill) => {
  useEffect(() => {
    const root = ref.current;
    const parts = [...root.querySelectorAll("[data-scroll]")];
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

// Everything on the page below a part, apart from bars and windows that stay in place
const partsBelow = (part) => {
  const below = [];
  for (let el = part; el && el !== document.body; el = el.parentElement) {
    for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
      if (getComputedStyle(next).position !== "fixed") below.push(next);
    }
  }
  return below;
};
let slides = [];

const Faq = ({ question, isStill, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  // The page is laid out once, then everything below slides from where it was.
  // Growing the answer bit by bit would lay out and redraw the page on every frame.
  const toggle = () => {
    if (isStill) return setIsOpen(!isOpen);
    const below = partsBelow(ref.current.parentElement);
    const before = below[0].getBoundingClientRect().top;
    slides.forEach((slide) => slide.cancel());
    flushSync(() => setIsOpen(!isOpen));
    const shift = before - below[0].getBoundingClientRect().top;
    slides = below.map((part) => part.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }));
  };

  return (
    <div className={`about-faq ${isOpen ? "is-open" : ""}`} ref={ref}>
      <h3><button type="button" aria-expanded={isOpen} onClick={toggle}>{question}<span className="mark"><Plus /></span></button></h3>
      <div className="answer" inert={!isOpen}><div>{children}</div></div>
    </div>
  );
};

// An answer's lines: text, or a label when the line starts with "- "
const Answer = ({ text }) => {
  const parts = [];
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const last = parts[parts.length - 1];
    if (!line.startsWith("- ")) parts.push(line);
    else if (Array.isArray(last)) last.push(line.slice(2));
    else parts.push([line.slice(2)]);
  }
  return parts.map((part, i) => (Array.isArray(part) ? <ul key={i}>{part.map((item, n) => <li key={n}>{item}</li>)}</ul> : <p key={i}>{part}</p>));
};

const boldName = (text) => text.split(/(Games of Gloss)/).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

// onEdit is only passed by the admin's editor, which shows every part standing still
export const AboutSection = ({ siteSettings, setActiveTab, onOpenQuiz, onOpenCustomOrder, onEdit }) => {
  const ref = useRef(null);
  const noteRef = useRef(null);
  const [isStill] = useState(() => Boolean(onEdit) || window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useScrollStory(ref, isStill);
  const text = aboutText(siteSettings);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.4) entry.target.classList.add("is-seen");
      entry.target.classList.toggle("is-near", entry.isIntersecting); // the stars only twinkle while they can be seen
    }, { threshold: [0, 0.4] });
    observer.observe(noteRef.current);
    return () => observer.disconnect();
  }, []);

  const goToShop = () => {
    setActiveTab("shop");
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const words = text.belief.split(/\s+/);
  const noteWords = text.noteText.split(/\s+/);
  const spot = (id, name, kind) => <EditSpot id={id} name={name} kind={kind} onEdit={onEdit} />;

  return (
    <div className={`about ${isStill ? "is-still" : ""}`} ref={ref}>
      <section className="about-open" data-scroll="pinned">
        <div className="about-stage">
          <div className="about-title" data-edit="open">
            <h1>{text.open1} <em>{text.open2} <span className="script">{text.open3}</span></em></h1>
            <p>{boldName(text.welcome)}</p>
            {spot("open", "Opening words", "is-text")}
          </div>
          <div className="about-hand" aria-hidden="true">
            {SIDE_NAILS.map((name) => <i key={name}><img src={photo(name)} alt="" /></i>)}
          </div>
          <div className="about-window" data-edit="openPhoto">
            <img src={text.openPhoto} alt="Press-on nails by Games of Gloss" />
            {spot("openPhoto", "Opening photo")}
          </div>
          <div className="about-born" data-edit="born">
            <h2>{text.bornTitle}</h2>
            <p>{text.bornText}</p>
            {spot("born", "Words on the photo", "is-card")}
          </div>
        </div>
      </section>

      <section className="about-belief" data-scroll="entering" style={{ "--n": words.length }}>
        <div className="container-custom">
          <div className="relative" data-edit="belief">
            <blockquote>{words.map((word, i) => <React.Fragment key={i}><span style={{ "--i": i }}>{word}</span> </React.Fragment>)}</blockquote>
            {spot("belief", "What you believe", "is-text")}
          </div>
          <div className="about-made relative" data-edit="made">
            <img src={text.madePhoto} alt="A nail artist decorating a press-on nail by hand" loading="lazy" />
            <div>
              <p>{text.made1}</p>
              <p>{text.made2}</p>
              <button type="button" className="glam-btn is-light" onClick={onOpenCustomOrder}><Brush />Design a custom set</button>
            </div>
            {spot("made", "Made by hand")}
          </div>
        </div>
      </section>

      <section className="about-promise">
        <div className="container-custom">
          <h2 className="relative" data-edit="promise">{text.promiseTitle} <span className="script">{text.promiseScript}</span>{spot("promise", "Promise title", "is-text")}</h2>
          <div className="promise-stack">
            {[1, 2, 3].map((n) => (
              <article key={n} data-edit={`promise${n}`} style={{ "--i": n - 1 }}>
                <img src={text[`promise${n}Photo`]} alt="" loading="lazy" />
                <div><h3>{text[`promise${n}Title`]}</h3><p>{text[`promise${n}Text`]}</p><small><Sparkles />{text[`promise${n}Tag`]}</small></div>
                {spot(`promise${n}`, `Promise card ${n}`)}
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="about-layers" data-scroll="pinned">
        <div className="container-custom layers-stage">
          <h2>{text.layersTitle}</h2>
          <div className="layer-scene" aria-hidden="true"><div><i /><i /><i /></div></div>
          <ol className="relative" data-edit="layers">
            {[1, 2, 3].map((n) => <li key={n}><h3>{text[`layer${n}Title`]}</h3><p>{text[`layer${n}Text`]}</p></li>)}
            {onEdit && <li className="is-spot">{spot("layers", "What goes into every nail", "is-text")}</li>}
          </ol>
        </div>
      </section>

      <CustomerReviews siteSettings={siteSettings} />

      <section className="about-note" ref={noteRef} style={{ "--n": noteWords.length }}>
        <div className="container-custom">
          {[...Array(9)].map((_, i) => <i key={i} className="twinkle" aria-hidden="true" />)}
          <div className="relative" data-edit="note">
            <blockquote>{noteWords.map((word, i) => <React.Fragment key={i}><span style={{ "--i": i }}>{word}</span> </React.Fragment>)}<em>{text.noteEm}</em></blockquote>
            <p className="script">{text.noteLove}</p>
            <p className="signed">{text.noteSigned}</p>
            {spot("note", "Love note", "is-text")}
          </div>
          <img className="note-logo" src="/images/logo/round.webp" alt="" loading="lazy" />
        </div>
      </section>

      <section className="about-faqs">
        <div className="container-custom">
          <div><div className="relative" data-edit="faqs"><h2>{text.faqTitle}</h2><p>{text.faqIntro}</p>{spot("faqs", "Questions title", "is-text")}</div></div>
          <div>
            {onEdit && <button type="button" className="add-review" onClick={() => onEdit("faq-new")}><Plus />Add a question</button>}
            {aboutFaqs(siteSettings).map((faq) => (
              <div key={faq.id} className="relative about-faq-spot" data-edit={`faq-${faq.id}`}>
                <Faq question={faq.question} isStill={isStill}><Answer text={faq.answer} /></Faq>
                {spot(`faq-${faq.id}`, faq.question, "is-row")}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="about-end">
        <div className="container-custom">
          <h2 className="relative" data-edit="end">{text.endTitle} <span className="script">{text.endScript}</span>{spot("end", "Last line", "is-text")}</h2>
          <div>
            <button type="button" className="glam-btn" onClick={goToShop}>Shop collections<ArrowRight /></button>
            <button type="button" className="glam-btn is-light" onClick={onOpenQuiz}><Sparkles />Find my vibe</button>
          </div>
        </div>
      </section>
    </div>
  );
};
