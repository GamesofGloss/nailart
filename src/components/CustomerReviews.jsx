import React, { useEffect, useState } from "react";
import { Star, CheckCircle, Plus } from "lucide-react";
import { homeReviews, homeText } from "../data/homeContent.js";
import { fetchReviews } from "../services/api.js";
import { EditSpot } from "./EditSpot.jsx";
import { ReviewForm } from "./ReviewForm.jsx";
import { Stars } from "./ProductReviews.jsx";
import { StatsPanel } from "./StatsPanel.jsx";
import { PhotoButtons } from "./PhotoViewer.jsx";
import { Photo } from "./Photo.jsx";

const LONG = 240; // letters

const Quote = ({ title, text }) => {
  const [isOpen, setIsOpen] = useState(false);
  const isLong = text.length > LONG;
  return (
    <blockquote className={`${isLong ? "is-long" : ""} ${isOpen ? "is-open" : ""}`}>
      {title && <b>{title}</b>}
      <p>{text}</p>
      {isLong && <button type="button" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>{isOpen ? "Show less" : "Read more"}</button>}
    </blockquote>
  );
};

export const CustomerReviews = ({ siteSettings, onEdit }) => {
  const text = homeText(siteSettings);
  const reviews = homeReviews(siteSettings);
  const [sent, setSent] = useState([]); // approved reviews that customers wrote
  const [isWriting, setIsWriting] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    fetchReviews().then((data) => isCurrent && setSent(data.reviews)).catch(() => {}); // the shop's own reviews still show
    return () => { isCurrent = false; };
  }, []);

  const showStats = text.showStats !== "no" && (onEdit || text.stat1 || text.stat2 || text.rating);

  return (
    <section className="glam-section reviews">
      <div className="container-custom">
        <div className="stats-panel">
          <div data-edit="reviews" className="relative">
            <EditSpot id="reviews" name="Reviews heading" label="Edit text" kind="is-text" onEdit={onEdit} />
            <h2>{text.reviewsTitle}</h2>
            <p>{text.reviewsIntro}</p>
          </div>
          {showStats && (
            <div data-edit="stats" className="relative stats-spot">
              <EditSpot id="stats" name="Your numbers" label="Edit numbers" kind="is-text" onEdit={onEdit} />
              <StatsPanel text={text} isEditing={Boolean(onEdit)} />
            </div>
          )}
        </div>

        {onEdit && !reviews.some((rev) => rev.id === "new") && (
          <button type="button" className="add-review" data-edit="review-new" onClick={() => onEdit("review-new")}>
            <Plus />Add a review
          </button>
        )}

        <div className="review-row">
          {reviews.map((rev) => (
            <figure key={rev.id} data-edit={`review-${rev.id}`} className="review-card">
              <EditSpot id={`review-${rev.id}`} name={`Review by ${rev.name}`} kind="is-card" onEdit={onEdit} />
              {rev.image && <PhotoButtons photos={[rev.image]} alt={`Photo from ${rev.name}`} />}
              <span className="stars" role="img" aria-label={`${rev.rating} stars`}>
                {[...Array(rev.rating)].map((_, i) => <Star key={i} />)}
              </span>
              <Quote text={rev.review} />
              <figcaption>
                <div>
                  <b>{rev.name}</b>{rev.city && `, ${rev.city}`}
                  <small>{rev.set}</small>
                  {rev.verified && <small className="verified"><CheckCircle />Verified order</small>}
                </div>
              </figcaption>
            </figure>
          ))}
          {sent.map((rev) => (
            <figure key={rev.id} className="review-card">
              <EditSpot id="customer-reviews" name={`Review from ${rev.name}`} label="Manage" kind="is-card" onEdit={onEdit} />
              {rev.photos.length > 0 && <PhotoButtons photos={rev.photos} shown={1} alt={`Photo from ${rev.name}`} />}
              <Stars rating={rev.rating} />
              <Quote title={rev.title} text={rev.review} />
              <figcaption>
                <div>
                  <b>{rev.name}</b>
                  {rev.productName && <small>{rev.productName}</small>}
                  {rev.verified && <small className="verified"><CheckCircle />Verified order</small>}
                </div>
                {rev.productImage && <Photo src={rev.productImage} alt="" loading="lazy" />}
              </figcaption>
            </figure>
          ))}
        </div>
        {!onEdit && reviews.length + sent.length === 0 && <p className="reviews-none">Wearing our nails? Be the first to show them off.</p>}
        <button type="button" className="glam-btn is-center" onClick={() => setIsWriting(true)}>Write a review</button>
        {isWriting && <ReviewForm onClose={() => setIsWriting(false)} />}
      </div>
    </section>
  );
};
