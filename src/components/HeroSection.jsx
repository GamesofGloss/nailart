import React from "react";
import { Sparkles, Star } from "lucide-react";
import { EditSpot } from "./EditSpot.jsx";
import { homeText } from "../data/homeContent.js";
import { Photo } from "./Photo.jsx";

export const HeroSection = ({ onOpenQuiz, onExploreShop, siteSettings, onEdit }) => {
  const text = homeText(siteSettings);
  const featuredSet = siteSettings?.featuredSet;
  const title = featuredSet?.title || "Glazed Goddess Almond";

  return (
    <section className="hero">
      <div data-edit="hero" className="hero-photo">
        <Photo isLarge src={featuredSet?.image || "/images/hero_nail.jpg"} alt={title} fetchPriority="high" />
        <p className="hero-tag">
          <span>{featuredSet?.label || "Featured Signature Set"}</span>
          {title}
        </p>
        <EditSpot id="hero" name="Main photo" label="Change photo" onEdit={onEdit} />
      </div>

      <div className="container-custom">
        <div className="hero-copy">
          <div data-edit="headline" className="relative">
            <EditSpot id="headline" name="Headline and intro" label="Edit text" kind="is-text" onEdit={onEdit} />
            <h1>
              {text.line1}
              <br />
              <em>{text.line2}</em> <span className="script">{text.line3}</span>
            </h1>
            <p className="hero-intro">{text.intro}</p>
          </div>

          <div className="hero-actions">
            <button type="button" className="glam-btn" onClick={onExploreShop}>Shop nails</button>
            <button type="button" className="glam-btn is-light" onClick={onOpenQuiz}><Sparkles />Find my vibe</button>
          </div>

          <ul className="hero-facts">
            <li><b>5x</b>reusable</li>
            <li><b>10 min</b>to put on</li>
            <li><b>Free</b>prep kit</li>
          </ul>

          {text.showQuote !== "no" && (text.quote || onEdit) && (
            <figure data-edit="quote" className="hero-quote">
              <EditSpot id="quote" name="Quote on the main photo" kind="is-card" onEdit={onEdit} />
              <span className="stars" role="img" aria-label="5 stars">
                {[...Array(5)].map((_, i) => <Star key={i} />)}
              </span>
              <blockquote>{text.quote || "Add a real customer's words here. Shoppers don't see this card while it's empty."}</blockquote>
              <figcaption>{text.quoteName}</figcaption>
            </figure>
          )}
        </div>
      </div>
    </section>
  );
};
