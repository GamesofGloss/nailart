import React, { useEffect, useRef, useState } from "react";
import { Camera, Heart, Star, X } from "lucide-react";
import { fetchJewelleryFromDb, fetchProductsFromDb, submitReview } from "../services/api.js";
import { sparkle } from "../utils/sparkles.js";

const MAX_PHOTOS = 3;
const PHOTO_SIZE = 1400; // longest side in pixels, plenty for a phone screen
const RATING_WORDS = ["", "Not for me", "It's okay", "Good", "Love it", "Obsessed!"];
const EMPTY = { rating: 0, title: "", review: "", name: "", nameFormat: "full", email: "", website: "" };

const nameChoices = (typed) => {
  const parts = (typed.trim() || "Aisha Khan").split(/\s+/);
  const initial = (word) => `${[...word][0].toUpperCase()}.`;
  const last = parts.length > 1 ? parts.at(-1) : "";
  return [
    ["full", parts.join(" ")],
    ...(last ? [["short", `${parts[0]} ${initial(last)}`], ["first", parts[0]]] : []),
    ["initials", initial(parts[0]) + (last && initial(last))],
    ["anonymous", "Anonymous"]
  ];
};

/** Makes a phone photo small enough to send on mobile data. Redrawing it also drops hidden details such as where it was taken. */
const shrinkPhoto = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, PHOTO_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("Empty photo");
    return { blob, preview: URL.createObjectURL(blob) };
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Without a product, the customer picks what the review is about */
export const ReviewForm = ({ product, onClose }) => {
  const ref = useRef(null);
  const photosRef = useRef([]);
  const errorRef = useRef(null);
  const [submitKey] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
  const [form, setForm] = useState(EMPTY);
  const [productId, setProductId] = useState(product ? product.id || product.customId || product._id : "");
  const [choices, setChoices] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("writing"); // 'writing' | 'sending' | 'sent'

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.focus();
    return () => {
      dialog.close();
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview));
    };
  }, []);

  useEffect(() => {
    if (product) return;
    Promise.allSettled([fetchProductsFromDb(), fetchJewelleryFromDb()]).then(([nails, jewellery]) =>
      setChoices({ nails: nails.value || [], jewellery: jewellery.value || [] })
    );
  }, [product]);

  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [error]);

  const change = (values) => {
    setForm((prev) => ({ ...prev, ...values }));
    setError("");
  };

  const addPhotos = async (e) => {
    const input = e.target;
    const files = Array.from(input.files);
    input.value = "";
    setError(files.length > MAX_PHOTOS - photos.length ? `You can add up to ${MAX_PHOTOS} photos` : "");
    for (const file of files.slice(0, MAX_PHOTOS - photos.length)) {
      try {
        const photo = await shrinkPhoto(file);
        setPhotos((prev) => [...prev, photo]);
      } catch {
        setError("We couldn't open that photo. Try a different one, or a screenshot of it.");
      }
    }
  };

  const send = async (e) => {
    e.preventDefault();
    const problem = !form.rating ? "Tap the stars to give a rating"
      : form.review.trim().length < 5 ? "Write a few words about your order"
        : !form.name.trim() ? "Add your name"
          : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? "Check your email address"
            : "";
    if (problem) {
      setError(problem);
      return;
    }
    setStatus("sending");
    setError("");
    const data = new FormData();
    for (const [key, value] of Object.entries({ ...form, productId, submitKey })) data.append(key, value);
    photos.forEach((photo, i) => data.append("photos", photo.blob, `photo-${i + 1}.jpg`));
    try {
      await submitReview(data);
      setStatus("sent");
      sparkle();
    } catch (err) {
      setError(err instanceof TypeError ? "We couldn't reach the shop. Check your connection and try again." : err.message);
      setStatus("writing");
    }
  };

  const options = (list) => list.map((item) => <option key={item.id} value={item.id}>{item.name}</option>);
  const names = nameChoices(form.name);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className="review-form"
      aria-label="Write a review"
      onCancel={(e) => {
        if (e.target !== ref.current) return; // file pickers also fire "cancel"
        e.preventDefault();
        if (status !== "sending") onClose();
      }}
    >
      <button type="button" className="close" onClick={onClose} disabled={status === "sending"} aria-label="Close"><X /></button>
      {status === "sent" ? (
        <div className="review-thanks">
          <span className="big-nail"><Heart /></span>
          <h2>Thank you, {form.name.trim().split(/\s+/)[0]}!</h2>
          <p>We read every review before it goes up. Yours will show in the shop once we've checked it.</p>
          <button type="button" className="glam-btn" onClick={onClose}>Done</button>
        </div>
      ) : (
        <form onSubmit={send} noValidate>
          <h2>Write a review</h2>
          {product ? (
            <div className="review-about"><img src={product.image} alt="" /><b>{product.name}</b></div>
          ) : (
            <label>
              What did you buy?
              <select value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Games of Gloss in general</option>
                {choices?.nails.length > 0 && <optgroup label="Nail sets">{options(choices.nails)}</optgroup>}
                {choices?.jewellery.length > 0 && <optgroup label="Jewellery">{options(choices.jewellery)}</optgroup>}
              </select>
            </label>
          )}

          <fieldset className="rate">
            <legend>Your rating</legend>
            <div>
              {[1, 2, 3, 4, 5].map((count) => (
                <label key={count} className={count <= form.rating ? "is-on" : ""}>
                  <input type="radio" name="rating" value={count} checked={form.rating === count} onChange={() => { change({ rating: count }); if (count === 5) sparkle(); }} />
                  <Star aria-hidden="true" /><span className="sr-only">{count} star{count > 1 ? "s" : ""}</span>
                </label>
              ))}
            </div>
            <p aria-live="polite">{RATING_WORDS[form.rating] || "Tap a star"}</p>
          </fieldset>

          <label>Review title<input value={form.title} maxLength={80} placeholder="Give your review a title" onChange={(e) => change({ title: e.target.value })} /></label>
          <label>Your review<textarea rows={4} value={form.review} maxLength={1000} placeholder="How do they look? How long did they last?" onChange={(e) => change({ review: e.target.value })} /></label>

          <div className="review-photos">
            <span>Photos (optional)</span>
            <small>Your nails, your jewellery, a selfie wearing them, or the unboxing. Anything goes.</small>
            <div>
              {photos.map((photo, i) => (
                <div key={photo.preview}>
                  <img src={photo.preview} alt={`Your photo ${i + 1}`} />
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => { URL.revokeObjectURL(photo.preview); setPhotos((prev) => prev.filter((item) => item !== photo)); }}><X /></button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label><Camera />Add<input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} /></label>
              )}
            </div>
          </div>

          <label>Your name<input value={form.name} maxLength={60} autoComplete="name" onChange={(e) => change({ name: e.target.value, nameFormat: "full" })} /></label>
          <label>
            Show my name as
            <select value={form.nameFormat} onChange={(e) => change({ nameFormat: e.target.value })}>
              {names.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label>Email address<input type="email" value={form.email} maxLength={120} autoComplete="email" inputMode="email" onChange={(e) => change({ email: e.target.value })} /><small>Never shown. We only use it to ask you about this review.</small></label>
          <input className="review-website" name="website" value={form.website} tabIndex={-1} autoComplete="off" aria-hidden="true" onChange={(e) => change({ website: e.target.value })} />

          <p className="error" role="alert" ref={errorRef}>{error}</p>
          <button className="glam-btn" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Submit review"}</button>
          <button type="button" className="glam-btn is-light" disabled={status === "sending"} onClick={onClose}>Cancel</button>
        </form>
      )}
    </dialog>
  );
};
