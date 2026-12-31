import React from "react";
import { Photo } from "./Photo.jsx";

export const BrandStory = () => (
  <section className="glam-section story">
    <div className="container-custom">
      <Photo isLarge src="/images/custom_nail.jpg" alt="A nail artist painting a press-on nail by hand" loading="lazy" />
      <div className="story-copy">
        <h2>Made by hand, <span className="script">made for you</span></h2>
        <p>
          Every tip is sculpted in India with salon-grade gel resin. We believe beauty lives in the little details: a
          perfectly styled set of nails, a ring that completes your outfit, or a little something that makes you feel
          confident and beautiful.
        </p>
        <p>Every piece is chosen to help you celebrate your individuality, without compromising on style or affordability.</p>
        <blockquote>Because you deserve to feel like your most glamorous self, every single day.</blockquote>
      </div>
    </div>
  </section>
);
