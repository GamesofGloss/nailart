import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Photo } from "./Photo.jsx";

const Viewer = ({ photos, start, alt, onClose }) => {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    dialog.querySelectorAll("img")[start]?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    return () => dialog.close();
  }, [start]);
  return (
    <dialog ref={ref} className="photo-viewer" aria-label={alt} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target.tagName !== "IMG" && onClose()}>
      <div>{photos.map((url) => <Photo key={url} isLarge src={url} alt={alt} />)}</div>
      <button type="button" aria-label="Close photo"><X /></button>
    </dialog>
  );
};

/** Customer photos cropped to fit their spot. A tap opens them whole, whatever their shape. */
export const PhotoButtons = ({ photos, shown = photos.length, alt }) => {
  const [open, setOpen] = useState(-1);
  const extra = photos.length - shown;
  return (
    <>
      {photos.slice(0, shown).map((url, i) => (
        <button key={url} type="button" className="photo-button" aria-label={`See the whole photo: ${alt}`} onClick={() => setOpen(i)}>
          <Photo src={url} alt="" loading="lazy" />
          {extra > 0 && i === shown - 1 && <span>+{extra} more</span>}
        </button>
      ))}
      {open >= 0 && <Viewer photos={photos} start={open} alt={alt} onClose={() => setOpen(-1)} />}
    </>
  );
};
