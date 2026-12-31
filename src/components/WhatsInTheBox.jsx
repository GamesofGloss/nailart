import React from "react";
import { aboutText } from "../data/aboutContent.js";
import { EditSpot } from "./EditSpot.jsx";

const ITEMS = [1, 2, 3, 4, 5, 6];
// The five things in the photo, each beside its arrow (placed in glam.css). The nails themselves are only in the list.
const LABELS = { 2: "tabs", 3: "glue", 4: "buffer", 5: "filer", 6: "pusher" };

/** The shop's own flat-lay photo with its labels as real text. On the homepage and the About page. */
export const WhatsInTheBox = ({ siteSettings, onEdit }) => {
  const text = aboutText(siteSettings);
  return (
    <section className="box">
      <div className="container-custom relative" data-edit="box">
        <div className="box-head">
          <img src="/images/box/bow.webp" alt="" loading="lazy" width="204" height="78" />
          <h2>{text.boxTitle}</h2>
          <p>{text.boxIntro}</p>
        </div>
        <div className="box-scene" aria-hidden="true">
          <img src="/images/box/scene-1120.webp" srcSet="/images/box/scene-800.webp 800w, /images/box/scene-1120.webp 1120w" sizes="(min-width: 1024px) 640px, 100vw" alt="" loading="lazy" decoding="async" />
          {Object.entries(LABELS).map(([n, name]) => <span key={n} className={`is-${name}`}>{text[`box${n}Title`]}</span>)}
        </div>
        <div className="box-list">
          <dl>
            {ITEMS.map((n) => <div key={n}><dt>{text[`box${n}Title`]}</dt><dd>{text[`box${n}Text`]}</dd></div>)}
          </dl>
          <p>{text.boxNote}</p>
        </div>
        <EditSpot id="box" name="What's in the box" onEdit={onEdit} />
      </div>
    </section>
  );
};
