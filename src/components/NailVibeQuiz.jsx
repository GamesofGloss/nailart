import React, { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { ArrowLeft, Check, MessageCircle, RotateCcw, ShoppingBag, Sparkles, Zap } from "lucide-react";
import { FEATURED_COLLECTIONS } from "../data/products.js";
import { fetchJewelleryFromDb, fetchProductsFromDb } from "../services/api.js";
import { lightPhoto } from "../utils/lightPhoto.js";
import { ART_LEVELS, COLORS, LOOKS, OCCASIONS, budgetChoices, matchLabel, matchQuiz } from "../utils/quizMatch.js";
import { createQuizResultsOrderUrl } from "../utils/whatsapp.js";
import { closestSet, isReadyMade, readySets } from "../../server/utils/readyMade.js";
import { NailShapeIcon } from "./NailShapeIcon.jsx";
import { Photo } from "./Photo.jsx";

const LENGTHS = [
  { id: "Short", hint: "Easy for typing and contact lenses", size: 34 },
  { id: "Medium", hint: "A bit of length, still practical", size: 48 },
  { id: "Long", hint: "Makes fingers look slimmer", size: 64 },
  { id: "Extra Long", hint: "Full drama", size: 82 }
];
const SHAPES = [
  { id: "Almond", hint: "Soft and slimming" },
  { id: "Oval", hint: "Natural and rounded" },
  { id: "Square", hint: "Neat, straight tips" },
  { id: "Coffin / Ballerina", hint: "Tapered with a flat tip" },
  { id: "Stiletto", hint: "Long, sharp point" }
];
const VIBES = {
  coquette: ["The Coquette Queen 🎀", "Sweet, romantic and all about the tiny details."],
  "clean-girl": ["The Clean Girl Icon 🤍", "Glossy, fresh and quietly expensive."],
  "cat-eye": ["The Midnight Muse 🔮", "A little mystery, and a shimmer that moves with you."],
  baddie: ["The Fearless Baddie 🖤", "Bold, sharp and never background noise."],
  wedding: ["The Romantic Dreamer 💍", "Soft whites, sparkle and happy tears."],
  chrome: ["The Glam Goddess ✨", "Mirror shine that catches every light."]
};

const buildQuestions = (products, covers) => {
  const caps = budgetChoices(products);
  return [
    {
      key: "looks", max: 2, layout: "photos",
      title: "Which hands do you wish were yours?", hint: "Go with your first feeling. Pick one or two.", skip: "I love them all",
      options: LOOKS.map((look) => ({ ...look, image: covers?.[look.id] || FEATURED_COLLECTIONS.find((c) => c.id === look.id)?.image }))
    },
    {
      key: "colors", max: 3, layout: "swatches",
      title: "Which colours do you wear most?", hint: "Think of your clothes and lipstick. Pick up to three.", skip: "Surprise me",
      options: COLORS
    },
    { key: "art", layout: "photos is-three", title: "How much is happening on the nail?", skip: "Not sure", options: ART_LEVELS },
    { key: "occasion", layout: "rows", title: "Where are you wearing them first?", skip: "Nowhere special, just for me", options: OCCASIONS },
    {
      key: "length", layout: "nails is-four", title: "How long feels like you?", skip: "Not sure, you choose",
      options: LENGTHS.map((item) => ({ ...item, label: item.id, shape: "Almond" }))
    },
    {
      key: "shape", layout: "nails", title: "Which tip shape do you like?", skip: "Not sure, you choose",
      options: SHAPES.map((item) => ({ ...item, label: item.id.split(" / ")[0], shape: item.id, size: 62 }))
    },
    caps.length > 0 && {
      key: "budget", layout: "rows", title: "What would you like to spend?", skip: "Any price is fine",
      options: caps.map((cap) => ({ id: cap, label: `Up to ₹${cap}` }))
    }
  ].filter(Boolean);
};

const Question = ({ question, value, onPick }) => {
  const picked = question.max ? value || [] : [value];
  return (
    <div className={`vibe-options is-${question.layout}`}>
      {question.options.map((option) => (
        <button key={option.id} type="button" aria-pressed={picked.includes(option.id)} onClick={() => onPick(option.id)}>
          {option.image && <Photo src={option.image} alt="" />}
          {option.swatch && <i className="swatch" style={{ background: `linear-gradient(135deg, ${option.swatch[0]} 50%, ${option.swatch[1]} 50%)` }} />}
          {option.shape && <span className="nail-tip"><NailShapeIcon shape={option.shape} className="tip-icon" style={{ height: option.size }} /></span>}
          <span className="words"><b>{option.label}</b>{option.hint && <small>{option.hint}</small>}</span>
          <span className="tick"><Check /></span>
        </button>
      ))}
    </div>
  );
};

export const NailVibeQuiz = ({ products: startProducts, siteSettings, onSelectProduct, onSelectJewellery, onAddToCart, onExploreShop, onOpenCustomOrder }) => {
  const [products, setProducts] = useState(startProducts);
  const [jewellery, setJewellery] = useState([]);
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(0);
  const [added, setAdded] = useState([]);
  const topRef = useRef(null);
  const nextTimer = useRef(null);

  // Ask the shop again each time the quiz opens, so sets added a minute ago are in it
  useEffect(() => {
    fetchProductsFromDb().then((list) => Array.isArray(list) && setProducts(list)).catch(() => {});
    fetchJewelleryFromDb().then((data) => setJewellery(Array.isArray(data) ? data : data?.products || [])).catch(() => {});
    // Photos for the later questions, ready before she gets there
    ART_LEVELS.forEach(({ image }) => { new Image().src = lightPhoto(image, 640); });
    return () => clearTimeout(nextTimer.current);
  }, []);

  const questions = useMemo(() => buildQuestions(products, siteSettings?.collectionCovers), [products, siteSettings]);
  const isDone = step >= questions.length;
  const question = questions[step];
  const result = useMemo(() => (isDone ? matchQuiz(answers, products, jewellery) : null), [isDone, answers, products, jewellery]);

  useEffect(() => {
    topRef.current?.closest(".modal-content")?.scrollTo(0, 0);
    if (step > 0) topRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (!isDone) return;
    confetti({ particleCount: 90, spread: 75, origin: { y: 0.5 }, zIndex: 10000, disableForReducedMotion: true, colors: ["#F3B6CB", "#D6B477", "#64263C", "#FFFFFF"] });
  }, [isDone]);

  const goTo = (next) => {
    clearTimeout(nextTimer.current);
    setStep(next);
  };

  const pick = (id) => {
    if (question.max) {
      setAnswers((prev) => {
        const now = prev[question.key] || [];
        const next = now.includes(id) ? now.filter((other) => other !== id) : [...now, id].slice(-question.max);
        return { ...prev, [question.key]: next };
      });
      return;
    }
    setAnswers((prev) => ({ ...prev, [question.key]: id }));
    clearTimeout(nextTimer.current);
    nextTimer.current = setTimeout(() => setStep(step + 1), 320); // long enough to see the choice land
  };

  const skip = () => {
    setAnswers((prev) => ({ ...prev, [question.key]: undefined }));
    goTo(step + 1);
  };

  const restart = () => {
    setAnswers({});
    setAdded([]);
    goTo(0);
  };

  if (isDone) {
    const [best, ...rest] = result.sets;
    const others = rest.filter((set, i) => set.fit >= 0.45 || i < 2).slice(0, 4);
    const [vibe, line] = VIBES[result.look];
    const withSet = ({ shape, length, size }) => ({ shape, defaultLength: length, defaultSize: size });
    // Her shape and length, when this set comes in them
    const inHerStyle = (product) => (isReadyMade(product) ? {
      ...product,
      ...withSet(closestSet(readySets(product), { shape: answers.shape, length: answers.length, size: product.defaultSize }))
    } : {
      ...product,
      shape: product.availableShapes?.includes(answers.shape) ? answers.shape : product.shape,
      defaultLength: product.availableLengths?.includes(answers.length) ? answers.length : product.defaultLength
    });
    const addSet = (product) => {
      const set = inHerStyle(product);
      onAddToCart({ ...set, type: "nails", selectedShape: set.shape, selectedLength: set.defaultLength, selectedSize: set.defaultSize || "M", quantity: 1 });
      setAdded((prev) => [...prev, product.id]);
    };
    const addButton = (product) => (
      <button type="button" className={`glam-btn ${added.includes(product.id) ? "is-done" : ""}`} onClick={() => addSet(product)}>
        {added.includes(product.id) ? <><Check />Added</> : <><ShoppingBag />Add to bag</>}
      </button>
    );

    return (
      <div className="vibe vibe-result" ref={topRef} tabIndex={-1}>
        <header>
          <p>Your nail vibe is</p>
          <h2>{vibe}</h2>
          <p>{line}</p>
        </header>

        {best ? (
          <>
            <article className="vibe-best">
              <button type="button" className="photo" onClick={() => onSelectProduct(inHerStyle(best.product))} aria-label={`See ${best.product.name}`}>
                <Photo src={best.product.image} alt="" />
                <span><Sparkles />{matchLabel(best)}</span>
              </button>
              <div>
                {isReadyMade(best.product) && <span className="ready-tag"><Zap />Pre-made nail set</span>}
                <h3>{best.product.name}</h3>
                <p className="product-price"><b>₹{best.product.price}</b>{best.product.originalPrice > best.product.price && <s>₹{best.product.originalPrice}</s>}</p>
                {best.reasons.length > 0 && <ul>{best.reasons.slice(0, 4).map((reason) => <li key={reason}><Check />{reason}</li>)}</ul>}
                {addButton(best.product)}
                <button type="button" className="product-more" onClick={() => onSelectProduct(inHerStyle(best.product))}>See photos and details</button>
              </div>
            </article>

            {(best.fit < 0.6 || result.missingColors.length > 0) && (
              <div className="vibe-custom">
                <p>
                  {result.missingColors.length > 0
                    ? `We don't have a ready set in ${result.missingColors.join(" or ")} yet, but our artists can make one for you.`
                    : "Not quite it? Our artists can make exactly what you pictured."}
                </p>
                <button type="button" className="glam-btn is-light" onClick={onOpenCustomOrder}>Ask for a custom set</button>
              </div>
            )}

            {others.length > 0 && (
              <section>
                <h3>{others[0].fit >= 0.6 ? "You'd love these too" : "More to look at"}</h3>
                <div className="vibe-more">
                  {others.map(({ product, fit, isOpen, reasons }) => (
                    <article key={product.id}>
                      <button type="button" onClick={() => onSelectProduct(inHerStyle(product))}>
                        <Photo src={product.image} alt="" />
                        {fit >= 0.6 && !isOpen && <small>{matchLabel({ fit })}</small>}
                        {isReadyMade(product) && <span className="ready-tag"><Zap />Pre-made nail set</span>}
                        <b>{product.name}</b>
                      </button>
                      <p>{reasons[0] || "Something a little different"}</p>
                      <strong>₹{product.price}</strong>
                      {addButton(product)}
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <p className="vibe-custom">New sets are on their way. Tell us your vibe and we'll make one for you.</p>
        )}

        {result.jewellery.length > 0 && (
          <section>
            <h3>Finish the look</h3>
            <div className="vibe-more">
              {result.jewellery.map((item) => (
                <article key={item.id || item.customId}>
                  <button type="button" onClick={() => onSelectJewellery(item)}>
                    <Photo src={item.image} alt="" />
                    <b>{item.name}</b>
                  </button>
                  <strong>₹{item.price}</strong>
                </article>
              ))}
            </div>
          </section>
        )}

        <footer>
          <a className="glam-btn vibe-wa" href={createQuizResultsOrderUrl({ vibe, answers, sets: result.sets.slice(0, 3) })} target="_blank" rel="noopener noreferrer">
            <MessageCircle />Ask us on WhatsApp
          </a>
          <button type="button" className="glam-btn is-light" onClick={onExploreShop}>See all nail sets</button>
          <button type="button" className="product-more" onClick={restart}><RotateCcw />Start again</button>
        </footer>
      </div>
    );
  }

  const count = question.max ? (answers[question.key] || []).length : 0;

  return (
    <div className="vibe" ref={topRef} tabIndex={-1}>
      <div className="vibe-top">
        <button type="button" onClick={() => goTo(step - 1)} disabled={step === 0} aria-label="Back"><ArrowLeft /></button>
        {/* A little hand that gets painted as she goes */}
        <div className="vibe-progress" role="img" aria-label={`Question ${step + 1} of ${questions.length}`}>
          {questions.map((q, i) => <i key={q.key} className={i < step ? "is-painted" : i === step ? "is-now" : ""} />)}
        </div>
      </div>

      <div className="vibe-question" key={question.key}>
        <h2>{question.title}</h2>
        {question.hint && <p>{question.hint}</p>}
        <Question question={question} value={answers[question.key]} onPick={pick} />
      </div>

      <div className="vibe-next">
        {count > 0
          ? <button type="button" className="glam-btn" onClick={() => goTo(step + 1)}>Next</button>
          : <button type="button" className="glam-btn is-light" onClick={skip}>{question.skip}</button>}
      </div>
    </div>
  );
};
