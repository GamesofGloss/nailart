import React, { useCallback, useEffect, useRef, useState } from "react";
import { Eye, MessageCircleHeart, Monitor, Plus, Quote, Smartphone, Star, Tablet, Type } from "lucide-react";
import { DEFAULT_TEXT, homeReviews, homeText } from "../../data/homeContent.js";
import { FEATURED_COLLECTIONS } from "../../data/products.js";
import { updateSiteSettings } from "../../services/api.js";
import { Photo, PhotoPicker, Sheet, SheetHead, hasUnusedLink, itemId } from "./AdminUi.jsx";

const DEFAULT_FEATURED = {
  label: "Featured Signature Set",
  title: "Glazed Goddess Almond",
  image: "/images/hero_nail.jpg"
};

const SECTIONS = [
  ["headline", "Headline", Type],
  ["hero", "Main photo"],
  ["quote", "Photo quote", Quote],
  ...FEATURED_COLLECTIONS.map((item) => [item.id, item.title]),
  ["reviews", "Reviews title", MessageCircleHeart],
  ["review-new", "Add a review", Plus]
];

const TEXT_SHEETS = {
  headline: {
    title: "Headline and intro",
    fields: [
      ["line1", "First line", 40],
      ["line2", "Second line (italic)", 40],
      ["line3", "Third line (gold)", 40],
      ["intro", "Intro", 400]
    ]
  },
  quote: {
    title: "Quote on the main photo",
    hint: "Only iPads and laptops show this. Phones don't have room for it.",
    canHide: true,
    fields: [["quote", "Quote", 200], ["quoteName", "Who said it", 60]]
  },
  reviews: {
    title: "Reviews title",
    fields: [["reviewsTitle", "Title", 80], ["reviewsIntro", "Line below it", 200]]
  }
};

const TextField = ({ label, value, onChange, maxLength, isLong, ...rest }) => {
  const Tag = isLong ? "textarea" : "input";
  return (
    <label>
      {label}
      <Tag value={value} maxLength={maxLength} rows={isLong ? 4 : undefined} onChange={(e) => onChange(e.target.value)} {...rest} />
    </label>
  );
};

// children(form, change, setIsUploading) draws the fields; every change shows in the preview at once
const EditSheet = ({ title, start, check, onDraft, onSave, onReset, onDelete, onClose, children }) => {
  const [form, setForm] = useState(start);
  const [error, setError] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => onDraft(form), [form, onDraft]);

  const run = async (action) => {
    setIsSaving(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(`Not saved. ${err.message}`);
      setIsSaving(false);
    }
  };

  return (
    <Sheet label={title} onClose={onClose} className="beside-preview">
      <SheetHead title={title} onClose={onClose} />
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const problem = hasUnusedLink(e.target) ? "Tap Use to add the link you pasted, or clear it" : check?.(form);
          if (problem) setError(problem);
          else run(() => onSave(form));
        }}
      >
        {children(form, (changes) => setForm((prev) => ({ ...prev, ...changes })), setIsUploading)}
        <p className="error" aria-live="polite">{error}</p>
        <button className="btn" disabled={isSaving || isUploading}>{isSaving ? "Saving…" : "Update homepage"}</button>
        {onReset && (
          <button type="button" className="btn soft" disabled={isSaving} onClick={() => run(onReset)}>Back to the original</button>
        )}
        {onDelete && (
          <button type="button" className="btn danger" disabled={isSaving} onClick={() => run(onDelete)}>Delete review</button>
        )}
      </form>
    </Sheet>
  );
};

const DEVICES = [
  ["phone", "Phone", Smartphone, 390],
  ["tablet", "iPad", Tablet, 820],
  ["laptop", "Laptop", Monitor, 1280]
];
const WIDEST_PHONE = 600; // on a real phone the preview fills the whole width

// The real homepage in a frame, drawn at the device's width and scaled to fit
const SitePreview = ({ device, settings, showSpot, onEdit }) => {
  const boxRef = useRef(null);
  const frameRef = useRef(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [isReady, setIsReady] = useState(false);

  const send = (message) => frameRef.current?.contentWindow?.postMessage(message, window.location.origin);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setBox(entry.contentRect));
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== window.location.origin || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type === "gog-preview-ready") setIsReady(true);
      if (e.data?.type === "gog-edit") onEdit(e.data.id);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onEdit]);

  const settingsText = JSON.stringify(settings);
  useEffect(() => {
    if (isReady) send({ type: "gog-settings", settings: JSON.parse(settingsText) });
  }, [isReady, settingsText]);

  useEffect(() => {
    if (isReady) send({ type: "gog-show", id: showSpot });
  }, [isReady, showSpot, device]);

  const deviceWidth = DEVICES.find(([id]) => id === device)[3];
  const width = device === "phone" && box.width <= WIDEST_PHONE ? box.width : deviceWidth;
  const scale = Math.min(1, box.width / width);
  const left = (box.width - width * scale) / 2;

  return (
    <div className={`site-preview is-${device}`}>
      <div className="address" aria-hidden="true"><i /><i /><i /><span>www.gamesofgloss.com</span></div>
      <div className="site-box" ref={boxRef}>
        {!isReady && <p className="quiet">Loading your homepage…</p>}
        {box.width > 0 && (
          <iframe
            ref={frameRef}
            title="Your homepage"
            src={`${window.location.pathname}?home-preview`}
            style={{ left, width, height: box.height / scale, transform: `scale(${scale})` }}
          />
        )}
      </div>
    </div>
  );
};

export const AdminHomepage = ({ nails, siteSettings, onUpdateSiteSettings, notify, onViewHome }) => {
  const [editing, setEditing] = useState(null); // an id from SECTIONS, or review-<id>
  const [draft, setDraft] = useState(null); // unsaved changes, shown in the preview only
  const [device, setDevice] = useState(() => (window.innerWidth <= WIDEST_PHONE ? "phone" : window.innerWidth < 960 ? "tablet" : "laptop"));
  const featured = { ...DEFAULT_FEATURED, ...siteSettings?.featuredSet };
  const covers = siteSettings?.collectionCovers || {};
  const savedText = siteSettings?.homeText || {};
  const reviews = homeReviews(siteSettings);
  const suggestions = nails
    .filter((item) => item.image)
    .map((item) => ({ id: itemId(item), name: item.name, image: item.image }))
    .filter((photo, i, list) => list.findIndex((other) => other.image === photo.image) === i);

  const collection = FEATURED_COLLECTIONS.find((item) => item.id === editing);
  const textSheet = TEXT_SHEETS[editing];
  const isNewReview = editing === "review-new";
  const review = isNewReview
    ? { id: "new", name: "", city: "", set: "", rating: 5, review: "", image: suggestions[0]?.image || DEFAULT_FEATURED.image, verified: false }
    : reviews.find((item) => `review-${item.id}` === editing);

  const withReview = (values) =>
    isNewReview ? [values, ...reviews] : reviews.map((item) => (item.id === values.id ? values : item));

  const shown = { featuredSet: featured, collectionCovers: covers, homeText: savedText, reviews };
  if (draft && editing === "hero") shown.featuredSet = draft;
  if (draft && collection) shown.collectionCovers = { ...covers, [editing]: draft.image };
  if (draft && textSheet) shown.homeText = { ...savedText, ...draft };
  if (draft && review) shown.reviews = withReview(draft);

  const open = useCallback((id) => {
    if (id === "quote") setDevice((now) => (now === "phone" ? "tablet" : now)); // the phone page doesn't have it
    setEditing(id);
  }, []);
  const close = () => {
    setEditing(null);
    setDraft(null);
  };

  const save = async (settings) => onUpdateSiteSettings(await updateSiteSettings(settings));
  const saveAndClose = async (message, settings, before) => {
    await save(settings);
    close();
    notify(message, () => save(before));
  };

  const saveHero = (values) => saveAndClose("Homepage updated", { featuredSet: values }, { featuredSet: featured });
  // A blank cover or text tells the server to go back to the original
  const saveCover = (image) =>
    saveAndClose("Cover updated", { collectionCovers: { [editing]: image } }, { collectionCovers: { [editing]: covers[editing] || "" } });
  const saveText = (values) => {
    const before = Object.fromEntries(Object.keys(values).map((key) => [key, savedText[key] || ""]));
    const changed = Object.fromEntries(
      Object.entries(values).map(([key, value]) => [key, value.trim() === DEFAULT_TEXT[key] ? "" : value])
    );
    return saveAndClose("Homepage updated", { homeText: changed }, { homeText: before });
  };
  const saveReviews = (message, list) =>
    saveAndClose(message, { reviews: list }, { reviews: siteSettings?.reviews || null });

  const textKeys = textSheet ? [...textSheet.fields.map(([key]) => key), ...(textSheet.canHide ? ["showQuote"] : [])] : [];
  const sheetProps = { onDraft: setDraft, onClose: close };

  return (
    <div className={`home-editor ${editing ? "is-editing" : ""}`}>
      <header className="page-head">
        <div className="page-title"><h1>Homepage</h1><p>Tap to change it</p></div>
        <div className="head-actions">
          <div className="view-switch" role="group" aria-label="Show the homepage as">
            {DEVICES.map(([id, label, Icon]) => (
              <button key={id} type="button" aria-pressed={device === id} aria-label={label} onClick={() => setDevice(id)}><Icon /><span>{label}</span></button>
            ))}
          </div>
          <button type="button" className="btn soft small" onClick={onViewHome} aria-label="View homepage"><Eye /><span>View</span></button>
        </div>
      </header>

      <div className="strip photo-strip" role="group" aria-label="Parts of the homepage">
        {SECTIONS.map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => open(id)}>
            {Icon ? (
              <i><Icon /></i>
            ) : (
              <Photo src={id === "hero" ? featured.image : covers[id] || FEATURED_COLLECTIONS.find((item) => item.id === id).image} />
            )}
            {label}
          </button>
        ))}
      </div>

      <SitePreview device={device} settings={shown} showSpot={editing} onEdit={open} />

      {editing === "hero" && (
        <EditSheet
          {...sheetProps}
          key={editing}
          title="Main photo"
          start={featured}
          onSave={saveHero}
          onReset={JSON.stringify(featured) !== JSON.stringify(DEFAULT_FEATURED) ? () => saveHero(DEFAULT_FEATURED) : null}
        >
          {(form, change, setIsUploading) => (
            <>
              <TextField label="Small label" value={form.label} onChange={(label) => change({ label })} />
              <TextField label="Title" value={form.title} onChange={(title) => change({ title })} />
              <PhotoPicker
                value={form.image}
                suggestions={suggestions}
                onBusyChange={setIsUploading}
                onPick={({ image, name }) => change({ image, ...(name && { title: name }) })}
              />
            </>
          )}
        </EditSheet>
      )}

      {collection && (
        <EditSheet
          {...sheetProps}
          key={editing}
          title={collection.title}
          start={{ image: covers[editing] || collection.image }}
          onSave={(values) => saveCover(values.image)}
          onReset={covers[editing] ? () => saveCover("") : null}
        >
          {(form, change, setIsUploading) => (
            <PhotoPicker
              value={form.image}
              suggestions={suggestions}
              onBusyChange={setIsUploading}
              onPick={({ image }) => change({ image })}
            />
          )}
        </EditSheet>
      )}

      {textSheet && (
        <EditSheet
          {...sheetProps}
          key={editing}
          title={textSheet.title}
          start={Object.fromEntries(textKeys.map((key) => [key, homeText(siteSettings)[key]]))}
          onSave={saveText}
          onReset={
            textKeys.some((key) => savedText[key])
              ? () => saveText(Object.fromEntries(textKeys.map((key) => [key, ""])))
              : null
          }
        >
          {(form, change) => (
            <>
              {textSheet.hint && <p className="quiet">{textSheet.hint}</p>}
              {textSheet.canHide && (
                <label className="check">
                  <input type="checkbox" checked={form.showQuote !== "no"} onChange={(e) => change({ showQuote: e.target.checked ? "yes" : "no" })} />
                  Show this quote
                </label>
              )}
              {textSheet.fields.map(([key, label, maxLength]) => (
                <TextField
                  key={key}
                  label={label}
                  value={form[key]}
                  maxLength={maxLength}
                  isLong={maxLength > 100}
                  placeholder={DEFAULT_TEXT[key]}
                  onChange={(value) => change({ [key]: value })}
                />
              ))}
              <p className="quiet">Leave a box empty to use the original words.</p>
            </>
          )}
        </EditSheet>
      )}

      {review && (
        <EditSheet
          {...sheetProps}
          key={editing}
          title={isNewReview ? "Add a review" : "Edit review"}
          start={review}
          check={(form) => (!form.review.trim() ? "Add what the customer said" : !form.name.trim() ? "Add the customer's name" : "")}
          onSave={(form) =>
            saveReviews(
              isNewReview ? "Review added" : "Review updated",
              withReview(isNewReview ? { ...form, id: Date.now().toString(36) } : form)
            )
          }
          onDelete={isNewReview ? null : () => saveReviews("Review deleted", reviews.filter((item) => item.id !== review.id))}
        >
          {(form, change, setIsUploading) => (
            <>
              <TextField label="What they said" value={form.review} maxLength={600} isLong onChange={(value) => change({ review: value })} />
              <TextField label="Customer name" value={form.name} maxLength={60} onChange={(name) => change({ name })} />
              <TextField label="City" value={form.city} maxLength={60} onChange={(city) => change({ city })} />
              <div>
                <span className="field-label">Stars</span>
                <div className="stars" role="group" aria-label="Stars">
                  {[1, 2, 3, 4, 5].map((count) => (
                    <button key={count} type="button" className={count <= form.rating ? "is-on" : ""} aria-pressed={count === form.rating} aria-label={`${count} star${count > 1 ? "s" : ""}`} onClick={() => change({ rating: count })}><Star /></button>
                  ))}
                </div>
              </div>
              <TextField label="What they bought" value={form.set} maxLength={80} onChange={(set) => change({ set })} />
              <PhotoPicker
                value={form.image}
                suggestions={suggestions}
                onBusyChange={setIsUploading}
                onPick={({ image, name }) => change({ image, ...(name && { set: name }) })}
              />
              <label className="check">
                <input type="checkbox" checked={form.verified} onChange={(e) => change({ verified: e.target.checked })} />
                Show "Verified Order"
              </label>
              <p className="quiet">Only turn this on if you've matched the review to a real order.</p>
            </>
          )}
        </EditSheet>
      )}
    </div>
  );
};
