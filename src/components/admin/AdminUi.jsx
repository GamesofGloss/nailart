import React, { useEffect, useRef, useState } from "react";
import { Camera, Check, ImageOff, Link2, X } from "lucide-react";
import { uploadImagesToImageKit } from "../../services/api.js";

const MAX_FILES_PER_UPLOAD = 8; // the server's limit

export const itemId = (item) => item.id || item.customId || item._id;
export const isLive = (item) => item.isAvailable !== false;
export const rupees = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
export const onlyDigits = (value) => value.replace(/\D/g, "");

export const formatDay = (date) =>
  new Date(date).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

export const discountText = (price, originalPrice) => {
  const saving = Number(originalPrice) - Number(price);
  return Number(price) > 0 && saving > 0
    ? `Save ${rupees(saving)} (${Math.round((saving / originalPrice) * 100)}% off)`
    : "";
};

/** True when a photo link was typed into the form but never added */
export const hasUnusedLink = (form) => Boolean(form.querySelector('input[type="url"]')?.value.trim());

export const isPhotoLink = (value) => /^https?:\/\/\S+\.\S+/.test(value);

export const uploadPhotos = async (fileList) => {
  const files = Array.from(fileList);
  const urls = [];
  for (let i = 0; i < files.length; i += MAX_FILES_PER_UPLOAD) {
    urls.push(...(await uploadImagesToImageKit(files.slice(i, i + MAX_FILES_PER_UPLOAD))));
  }
  if (!urls.length) throw new Error("The photo didn't upload. Please try again.");
  return urls;
};

/** A product photo that says so when its link is dead, instead of showing a broken image */
export const Photo = ({ src, alt = "" }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return <span className="no-photo"><ImageOff /><small>Photo missing</small></span>;
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailedSrc(src)} />;
};

/** A number worth knowing. It's a button when there's somewhere to go. */
export const Stat = ({ icon: Icon, value, label, tone = "", onClick }) => {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag className={`stat ${tone}`} {...(onClick && { type: "button", onClick })}>
      <span className="stat-icon"><Icon /></span>
      <strong>{value}</strong>
      <small>{label}</small>
    </Tag>
  );
};

/**
 * A panel that slides up on phones and opens in the middle on laptops.
 * `full` fills the phone screen instead, for the product editor.
 */
export const Sheet = ({ label, onClose, full = false, className = "", children }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.focus(); // otherwise the first button inside gets a focus ring
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={`${full ? "full" : "sheet"} ${className}`}
      aria-label={label}
      onCancel={(e) => {
        if (e.target !== ref.current) return; // file pickers also fire "cancel"
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => {
        if (e.target === ref.current && !ref.current.open) onClose();
      }}
      onClick={(e) => {
        if (!full && e.target === ref.current) onClose();
      }}
    >
      {full ? children : <div className="sheet-body">{children}</div>}
    </dialog>
  );
};

export const SheetHead = ({ title, onClose }) => (
  <div className="sheet-head">
    <h2>{title}</h2>
    <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
      <X />
    </button>
  </div>
);

export const Switch = ({ checked, onChange, label, disabled }) => (
  <button
    type="button"
    role="switch"
    className="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
  >
    <i />
  </button>
);

export const Segments = ({ label, value, options, onChange }) => (
  <div className="segments" role="group" aria-label={label}>
    {options.map(([id, text]) => (
      <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
        {text}
      </button>
    ))}
  </div>
);

export const FilterChips = ({ label, value, options, onChange }) => (
  <div className="strip" role="group" aria-label={label}>
    {options.map(([id, text]) => (
      <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
        {text}
      </button>
    ))}
  </div>
);

/** Asks before something that can't be undone. `word` makes the person type it first. */
export const ConfirmSheet = ({ title, text, action, keep = "Cancel", word, onConfirm, onClose, children }) => {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (word && typed.trim().toUpperCase() !== word) {
      setError(`Type ${word} to confirm`);
      return;
    }
    setIsBusy(true);
    try {
      await onConfirm();
    } catch (err) {
      setError(err.message);
      setIsBusy(false);
    }
  };

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHead title={title} onClose={onClose} />
      <p>{text}</p>
      <form className="actions" onSubmit={handleSubmit}>
        {word && (
          <label>
            Type {word} to confirm
            <input
              value={typed}
              autoComplete="off"
              autoCapitalize="characters"
              onChange={(e) => {
                setTyped(e.target.value);
                setError("");
              }}
            />
          </label>
        )}
        <p className="error" aria-live="polite">{error}</p>
        {children}
        <button className="btn danger" disabled={isBusy}>{isBusy ? "Please wait…" : action}</button>
        <button type="button" className="btn soft" onClick={onClose}>{keep}</button>
      </form>
    </Sheet>
  );
};

/** Choose one photo: upload it, take it from a product, or paste a link */
export const PhotoPicker = ({ value, suggestions, onPick, onBusyChange }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  const handleUpload = async (e) => {
    const input = e.target;
    if (!input.files.length) return;
    setError("");
    setIsUploading(true);
    onBusyChange(true);
    try {
      const [url] = await uploadPhotos(input.files);
      onPick({ image: url });
    } catch (err) {
      setError(err.message);
    } finally {
      input.value = "";
      setIsUploading(false);
      onBusyChange(false);
    }
  };

  const addLink = () => {
    const url = link.trim();
    if (!isPhotoLink(url)) {
      setError("Paste a full link that starts with https://");
      return;
    }
    onPick({ image: url });
    setLink("");
    setError("");
  };

  const photos = suggestions.some((s) => s.image === value) ? suggestions : [{ image: value }, ...suggestions];

  return (
    <div className="picker">
      <span className="field-label">Photo</span>
      <div className="picker-grid">
        <label className={`add-photo${isUploading ? " is-busy" : ""}`}>
          <Camera />
          {isUploading ? "Uploading…" : "Upload"}
          <input type="file" accept="image/*" disabled={isUploading} onChange={handleUpload} />
        </label>
        {photos.map((photo) => (
          <button
            key={photo.image}
            type="button"
            aria-pressed={photo.image === value}
            aria-label={photo.name ? `Use the ${photo.name} photo` : "Current photo"}
            onClick={() => {
              onPick(photo);
              setLink("");
              setError("");
            }}
          >
            <Photo src={photo.image} />
            {photo.image === value && <Check />}
          </button>
        ))}
      </div>
      <label>
        Or paste a photo link
        <span className="with-button">
          <input
            type="url"
            value={link}
            placeholder="https://"
            autoComplete="off"
            onChange={(e) => {
              setLink(e.target.value);
              setError("");
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              addLink();
            }}
          />
          <button type="button" className="btn soft" onClick={addLink}><Link2 />Use</button>
        </span>
      </label>
      <p className="error" aria-live="polite">{error}</p>
    </div>
  );
};
