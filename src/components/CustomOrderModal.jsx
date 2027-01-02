import React, { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, MessageCircle, Palette, X } from "lucide-react";
import { SavedNailSizes } from "./SavedNailSizes.jsx";
import { SizingPhotos } from "./SizingPhotos.jsx";
import { useSavedNailSizes } from "../utils/useSavedNailSizes.js";
import { formatWidths, shopDate } from "../utils/orderDetails.js";
import { shrinkPhoto } from "../utils/shrinkPhoto.js";
import { createWhatsAppUrl } from "../utils/whatsapp.js";
import { sendCustomOrder } from "../services/api.js";
import { sparkle } from "../utils/sparkles.js";
import { BRAND_CONFIG } from "../config/brandConfig.js";

const MAX_PHOTOS = 3;
const SIZES = ["XS", "S", "M", "L", "Custom"];
const STYLES = [
  "Coquette & Pearls 🎀", "Clean Girl Glaze 🤍", "Magnetic Cat Eye 🔮", "Baddie Chrome & Thorns 🖤",
  "Bridal Couture 💍", "Y2K / Kawaii Art 🌸", "Moody Gothic Velvet 🍷"
];
const BUDGETS = ["Under ₹799", "₹799–₹999", "₹1000+"];

const Choices = ({ title, options, value, onPick, className = "" }) => (
  <fieldset className={`custom-choices ${className}`}>
    <legend>{title}</legend>
    <div>
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onPick(option)}>{option.split(" / B")[0]}</button>
      ))}
    </div>
  </fieldset>
);

export const CustomOrderModal = ({ onClose }) => {
  const [form, setForm] = useState({
    shape: "Almond", length: "Medium", size: "M", aesthetic: "", budget: "", description: "", neededBy: "", name: "", phone: "", website: ""
  });
  const [photos, setPhotos] = useState([]);
  const [widths, saveWidths] = useSavedNailSizes();
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [reference, setReference] = useState("");
  const [key] = useState(() => crypto.randomUUID?.() || "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => // the same on every try, so a retry can't send it twice
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
  const errorRef = useRef(null);
  const topRef = useRef(null);
  const photosRef = useRef([]);

  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview)), []);
  useEffect(() => { if (error) errorRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [error]);
  useEffect(() => { if (reference) {
    topRef.current?.closest(".modal-content").scrollTo({ top: 0, behavior: "instant" });
    topRef.current?.focus({ preventScroll: true });
  } }, [reference]);

  const change = (values) => {
    setForm((prev) => ({ ...prev, ...values }));
    setError("");
  };
  const typing = (field) => (e) => change({ [field]: e.target.value });
  const measurements = form.size === "Custom" && widths ? widths : undefined;

  const addPhotos = async (e) => {
    const input = e.target;
    const files = Array.from(input.files);
    input.value = "";
    const room = MAX_PHOTOS - photos.length;
    setError(files.length > room ? `You can add up to ${MAX_PHOTOS} photos` : "");
    for (const file of files.slice(0, room)) {
      try {
        const photo = await shrinkPhoto(file);
        setPhotos((prev) => [...prev, photo]);
      } catch {
        setError("We couldn't open that photo. Try a different one, or a screenshot of it.");
      }
    }
  };
  const removePhoto = (photo) => {
    URL.revokeObjectURL(photo.preview);
    setPhotos((prev) => prev.filter((other) => other !== photo));
  };

  const send = async (e) => {
    e.preventDefault();
    if (isSending) return;
    const problem = !form.description.trim() && !photos.length ? "Describe your set or add an inspiration photo"
      : !form.name.trim() ? "Add your name"
        : !/^(?:0091|91|0)?[6-9]\d{9}$/.test(form.phone.replace(/\D/g, "")) ? "Enter your 10-digit WhatsApp number"
          : form.neededBy && form.neededBy < shopDate() ? "Choose a date that hasn't passed"
            : "";
    if (problem) {
      setError(problem);
      return;
    }
    setIsSending(true);
    setError("");
    const data = new FormData();
    data.append("payload", JSON.stringify({ ...form, key, measurements }));
    photos.forEach((photo, i) => data.append("inspiration", photo.blob, `inspiration-${i + 1}.jpg`));
    try {
      setReference((await sendCustomOrder(data)).reference);
      sparkle();
    } catch (err) {
      setError(err instanceof TypeError ? "We couldn't reach the shop. Check your connection and try again." : err.message);
    } finally {
      setIsSending(false);
    }
  };

  const whatsAppMessage = [
    "Hi Games of Gloss! I'd like to request a custom nail set from the website.",
    `Shape: ${form.shape} · Length: ${form.length} · Size: ${form.size}`,
    formatWidths(measurements),
    [form.aesthetic && `Style: ${form.aesthetic}`, form.budget && `Budget: ${form.budget}`].filter(Boolean).join(" · "),
    form.description, form.neededBy && `Needed by: ${form.neededBy}`,
    "Please confirm the quote and timeline. I'll attach any inspiration photos here."
  ].filter(Boolean).join("\n");
  const needsSizing = form.size === "Custom" && !measurements;
  const followUp = `Hi Games of Gloss! I sent custom order request ${reference} on the website.${needsSizing ? " Here are my 2 sizing photos: my thumb, and my four fingers, beside a coin." : ""}`;

  return (
    <div className="modal-backdrop">
      <div className="modal-content modal-content-md custom-order" role="dialog" aria-modal="true" aria-label="Custom nail set">
        <button type="button" onClick={onClose} disabled={isSending} className="modal-close-btn" aria-label="Close"><X className="w-5 h-5" /></button>

        {reference ? (
          <div className="custom-done" ref={topRef} tabIndex={-1}>
            <CheckCircle2 aria-hidden="true" />
            <h2>We've got your request!</h2>
            <p>Your request number is <b>{reference}</b>. We'll message you on WhatsApp with a price and a date. You don't pay anything until you say yes.</p>
            {needsSizing && (
              <SizingPhotos><b>Last step: send both photos on WhatsApp.</b> The button below opens our chat. They are not uploaded to this website.</SizingPhotos>
            )}
            <a className={`glam-btn ${needsSizing ? "" : "is-light"}`} href={createWhatsAppUrl(followUp)} target="_blank" rel="noopener noreferrer">
              <MessageCircle />{needsSizing ? "Send my sizing photos" : "Message us on WhatsApp"}
            </a>
            <button type="button" className="glam-btn is-light" onClick={onClose}>Done</button>
          </div>
        ) : (
          <form onSubmit={send} noValidate>
            <header>
              <Palette aria-hidden="true" />
              <h2>Design your own nail set</h2>
              <p>Tell us what you'd love and send it right here. We'll reply with a price on WhatsApp.</p>
            </header>

            <div className="custom-photos">
              <h3>Your inspiration</h3>
              <p>Add up to {MAX_PHOTOS} photos or screenshots, like a Pinterest pin or your outfit.</p>
              <div>
                {photos.map((photo, i) => (
                  <div key={photo.preview}>
                    <img src={photo.preview} alt={`Inspiration ${i + 1}`} />
                    <button type="button" aria-label={`Remove photo ${i + 1}`} disabled={isSending} onClick={() => removePhoto(photo)}><X /></button>
                  </div>
                ))}
                {photos.length < MAX_PHOTOS && (
                  <label><Camera />Add photo<input type="file" accept="image/*" multiple className="sr-only" onChange={addPhotos} disabled={isSending} /></label>
                )}
              </div>
            </div>

            <label>Describe your set
              <textarea rows={4} maxLength={1500} value={form.description} onChange={typing("description")} placeholder="Milky white French with 3D chrome bows on the thumb and ring finger" />
            </label>

            <Choices title="Shape" options={BRAND_CONFIG.shapes.map(({ id }) => id)} value={form.shape} onPick={(shape) => change({ shape })} />
            <Choices title="Length" options={BRAND_CONFIG.lengths.map(({ id }) => id)} value={form.length} onPick={(length) => change({ length })} />
            <Choices title="Size" className="is-small" options={SIZES} value={form.size} onPick={(size) => change({ size })} />
            {form.size === "Custom" && (
              <>
                {!measurements && <SizingPhotos><b>You'll send these on WhatsApp.</b> After you send this request, we'll open our chat so you can add both photos. They are not uploaded to this website.</SizingPhotos>}
                <div className="order-handoff"><SavedNailSizes value={widths} onChange={saveWidths} /></div>
              </>
            )}
            <Choices title="Style (optional)" className="is-wide" options={STYLES} value={form.aesthetic} onPick={(aesthetic) => change({ aesthetic: aesthetic === form.aesthetic ? "" : aesthetic })} />
            <Choices title="Budget (optional)" options={BUDGETS} value={form.budget} onPick={(budget) => change({ budget: budget === form.budget ? "" : budget })} />

            <label>When do you need it? (optional)<input type="date" min={shopDate()} value={form.neededBy} onChange={typing("neededBy")} /></label>
            <label>Your name<input value={form.name} maxLength={120} autoComplete="name" onChange={typing("name")} /></label>
            <label>WhatsApp number<input type="tel" inputMode="tel" maxLength={20} autoComplete="tel" value={form.phone} onChange={typing("phone")} /><small>Only used to talk to you about this order.</small></label>
            <input className="custom-website" name="website" value={form.website} tabIndex={-1} autoComplete="off" aria-hidden="true" onChange={typing("website")} />

            <p className="error" role="alert" ref={errorRef}>{error}</p>
            <button className="glam-btn" disabled={isSending}>{isSending ? "Sending…" : "Send my request"}</button>
            <a className="product-more" href={createWhatsAppUrl(whatsAppMessage)} target="_blank" rel="noopener noreferrer">Or ask on WhatsApp instead</a>
          </form>
        )}
      </div>
    </div>
  );
};
