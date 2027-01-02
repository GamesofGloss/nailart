import React from "react";
import { MessageCircle } from "lucide-react";

const PHOTOS = [
  { src: "/images/coin_method_thumb.jpeg", title: "Your thumb", alt: "A thumb laid flat next to a coin" },
  { src: "/images/coin_method_fingers.jpeg", title: "Your four fingers", alt: "Four fingers laid flat next to a coin" }
];

const HowTo = () => (
  <>
    <p>No measuring needed. Lay your hand flat beside any ₹1, ₹2, ₹5 or ₹10 coin.</p>
    <ol>
      {PHOTOS.map(({ src, title, alt }, i) => (
        <li key={src}><img src={src} alt={alt} loading="lazy" /><b>{i + 1}. {title}</b></li>
      ))}
    </ol>
    <p>Hold your phone straight above, in bright light with no shadow on your nails.</p>
  </>
);

/** How to take the two photos we size a custom set from. `children` says when they are sent. */
export const SizingPhotos = ({ children, isFolded = false }) => {
  const send = <p className="sizing-send"><MessageCircle aria-hidden="true" /><span>{children}</span></p>;
  if (isFolded) {
    return (
      <section className="sizing-photos is-folded" aria-label="Photos for your custom size">
        {send}
        <details><summary>See how to take the 2 photos</summary><HowTo /></details>
      </section>
    );
  }
  return (
    <section className="sizing-photos" aria-label="Photos for your custom size">
      <h3>Take 2 photos for your size</h3>
      <HowTo />
      {send}
    </section>
  );
};
