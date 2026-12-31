// Shared by the homepage and About page editors
import React, { useEffect, useRef, useState } from "react";
import { Eye, Monitor, Smartphone, Tablet } from "lucide-react";
import { Sheet, SheetHead, hasUnusedLink } from "./AdminUi.jsx";

export const TextField = ({ label, value, onChange, maxLength, isLong, ...rest }) => {
  const Tag = isLong ? "textarea" : "input";
  return (
    <label>
      {label}
      <Tag value={value} maxLength={maxLength} rows={isLong ? 4 : undefined} onChange={(e) => onChange(e.target.value)} {...rest} />
    </label>
  );
};

// children(form, change, setIsUploading) draws the fields; every change shows in the preview at once
export const EditSheet = ({ title, start, check, saveLabel, deleteLabel, onDraft, onSave, onReset, onDelete, onClose, children }) => {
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
        <button className="btn" disabled={isSaving || isUploading}>{isSaving ? "Saving…" : saveLabel}</button>
        {onReset && (
          <button type="button" className="btn soft" disabled={isSaving} onClick={() => run(onReset)}>Back to the original</button>
        )}
        {onDelete && (
          <button type="button" className="btn danger" disabled={isSaving} onClick={() => run(onDelete)}>{deleteLabel}</button>
        )}
      </form>
    </Sheet>
  );
};

export const DEVICES = [
  ["phone", "Phone", Smartphone, 390],
  ["tablet", "iPad", Tablet, 820],
  ["laptop", "Laptop", Monitor, 1280]
];
export const WIDEST_PHONE = 600; // on a real phone the preview fills the whole width
export const thisDevice = () => (window.innerWidth <= WIDEST_PHONE ? "phone" : window.innerWidth < 960 ? "tablet" : "laptop");

/** The editor's top: which page, which screen size, and a way to see it live */
export const EditorHead = ({ page, onPage, device, onDevice, onView }) => (
  <header className="page-head">
    <div className="page-title"><h1>{page === "about" ? "About us" : "Homepage"}</h1><p>Tap to change it</p></div>
    <div className="page-switch" role="group" aria-label="Page to edit">
      {[["homepage", "Homepage"], ["about", "About us"]].map(([id, label]) => (
        <button key={id} type="button" aria-pressed={page === id} onClick={() => onPage(id)}>{label}</button>
      ))}
    </div>
    <div className="head-actions">
      <div className="view-switch" role="group" aria-label="Show the page as">
        {DEVICES.map(([id, label, Icon]) => (
          <button key={id} type="button" aria-pressed={device === id} aria-label={label} onClick={() => onDevice(id)}><Icon /><span>{label}</span></button>
        ))}
      </div>
      <button type="button" className="btn soft small" onClick={onView} aria-label="View it on the website"><Eye /><span>View</span></button>
    </div>
  </header>
);

// The real page in a frame, drawn at the device's width and scaled to fit
export const SitePreview = ({ page, device, settings, showSpot, onEdit }) => {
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
        {!isReady && <p className="quiet">Loading your page…</p>}
        {box.width > 0 && (
          <iframe
            ref={frameRef}
            title={page === "about" ? "Your About page" : "Your homepage"}
            src={`${window.location.pathname}?home-preview&page=${page}`}
            style={{ left, width, height: box.height / scale, transform: `scale(${scale})` }}
          />
        )}
      </div>
    </div>
  );
};
