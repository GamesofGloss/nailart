import React from "react";
import { Photo } from "./Photo.jsx";

const STEPS = [
  ["Prep and buff", "Gently push back your cuticles with the wooden stick. Lightly buff each nail with the mini buffer, then wipe with the alcohol pad to remove natural oils."],
  ["Size and stick", "Choose the best size for each finger. Use a drop of glue for 2–3 weeks of wear, or the jelly tabs for 3–5 days of reusable glam."],
  ["Press and slay", "Start at your cuticle at a 45-degree angle, then press firmly for 20 seconds. Admire your salon-worthy manicure!"]
];

export const BrandStory = () => (
  <>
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

    <section className="glam-section steps">
      <div className="container-custom">
        <h2>Salon nails in 10 minutes</h2>
        <ol>
          {STEPS.map(([title, text]) => (
            <li key={title}><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
        <p className="steps-note">No drills and no thinning. Take them off gently, keep them safe and wear them up to 5 times.</p>
      </div>
    </section>
  </>
);
