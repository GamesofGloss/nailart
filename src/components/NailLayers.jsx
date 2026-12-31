import React, { useRef, useState } from "react";
import { aboutText } from "../data/aboutContent.js";
import { useScrollStory } from "../utils/useScrollStory.js";
import { EditSpot } from "./EditSpot.jsx";
import base from "../assets/layers/base.webp";
import shimmer1 from "../assets/layers/shimmer-1.webp";
import shimmer2 from "../assets/layers/shimmer-2.webp";
import shimmer3 from "../assets/layers/shimmer-3.webp";
import shimmer4 from "../assets/layers/shimmer-4.webp";
import shimmer5 from "../assets/layers/shimmer-5.webp";
import dim from "../assets/layers/dim.webp";
import shadow from "../assets/layers/shadow.webp";
import glass from "../assets/layers/glass.webp";
import "../layers.css";

const SHIMMER = [shimmer1, shimmer2, shimmer3, shimmer4, shimmer5];
// Every picture is the same size, so they line up exactly
const [WIDTH, HEIGHT] = [677, 757];
const Layer = (props) => <img alt="" width={WIDTH} height={HEIGHT} loading="lazy" decoding="async" {...props} />;

/** The page holds still while a nail comes apart into its layers. On the homepage and the About page. */
export const NailLayers = ({ siteSettings, onEdit }) => {
  const ref = useRef(null);
  const [isStill] = useState(() => Boolean(onEdit) || window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useScrollStory(ref, isStill);
  const text = aboutText(siteSettings);

  return (
    <div className={`layers ${isStill ? "is-still" : ""}`} ref={ref}>
      <section className="layers-pin" data-scroll="pinned">
        <div className="container-custom layers-stage">
          <h2>{text.layersTitle}</h2>
          <div className="layer-scene" aria-hidden="true">
            <div className="nail-stack" style={{ "--shape": `${WIDTH} / ${HEIGHT}` }}>
              <span><Layer src={base} /></span>
              <span>
                <Layer src={shadow} className="cast" />
                {SHIMMER.map((src, i) => <Layer key={src} src={src} className={i ? "shimmer" : ""} style={{ "--n": i - 1 }} />)}
                <Layer src={dim} className="dim" />
              </span>
              <span><Layer src={glass} /></span>
            </div>
          </div>
          <ol className="relative" data-edit="layers">
            {[1, 2, 3].map((n) => <li key={n}><h3>{text[`layer${n}Title`]}</h3><p>{text[`layer${n}Text`]}</p></li>)}
            {onEdit && <li className="is-spot"><EditSpot id="layers" name="What goes into every nail" kind="is-text" onEdit={onEdit} /></li>}
          </ol>
        </div>
      </section>
    </div>
  );
};
