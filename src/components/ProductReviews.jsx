import React, { useEffect, useState } from "react";
import { CheckCircle, Star } from "lucide-react";
import { fetchReviews } from "../services/api.js";
import { ReviewForm } from "./ReviewForm.jsx";
import { PhotoButtons } from "./PhotoViewer.jsx";

const PAGE = 5;
const SORTS = {
  newest: ["Most recent", (a, b) => new Date(b.createdAt) - new Date(a.createdAt)],
  highest: ["Highest rating", (a, b) => b.rating - a.rating],
  lowest: ["Lowest rating", (a, b) => a.rating - b.rating],
  photos: ["Photos first", (a, b) => b.photos.length - a.photos.length]
};

export const Stars = ({ rating }) => (
  <span className="stars" role="img" aria-label={`${Number(rating.toFixed(1))} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <span key={n} className="star"><Star /><Star style={{ clipPath: `inset(0 ${100 - Math.min(1, Math.max(0, rating - n + 1)) * 100}% 0 0)` }} /></span>
    ))}
  </span>
);

const day = (date) => new Date(date).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" });

/** Average, star bars, photos and every approved review of one product, with a button to write one */
export const ProductReviews = ({ product }) => {
  const id = product.id || product.customId || product._id;
  const [data, setData] = useState(null); // { reviews, summary }
  const [hasFailed, setHasFailed] = useState(false);
  const [sort, setSort] = useState("newest");
  const [shown, setShown] = useState(PAGE);
  const [isWriting, setIsWriting] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    fetchReviews(id)
      .then((result) => isCurrent && setData(result))
      .catch(() => isCurrent && setHasFailed(true));
    return () => { isCurrent = false; };
  }, [id]);

  const reviews = data ? [...data.reviews].sort(SORTS[sort][1]) : [];
  const total = data?.summary.total || 0;
  const photos = reviews.flatMap((review) => review.photos);

  return (
    <section className="product-reviews" aria-label="Customer reviews">
      <h3>Customer reviews</h3>
      {total > 0 && (
        <div className="review-summary">
          <div><b>{data.summary.average.toFixed(1)}</b><Stars rating={data.summary.average} /><small>Based on {total} review{total > 1 ? "s" : ""}</small></div>
          <ul>
            {data.summary.stars.map(({ rating, count }) => (
              <li key={rating}><span>{rating}<Star /></span><i><i style={{ width: `${(count / total) * 100}%` }} /></i><small>{count}</small></li>
            ))}
          </ul>
        </div>
      )}
      {data && !total && <p className="review-none">No reviews yet. Bought this one? Be the first to tell everyone about it.</p>}
      {hasFailed && <p className="review-none">We couldn't load the reviews just now.</p>}
      <button type="button" className="glam-btn" onClick={() => setIsWriting(true)}>Write a review</button>

      {photos.length > 0 && (
        <div className="review-gallery">
          <h4>Customer photos</h4>
          <div><PhotoButtons photos={photos} alt="Customer photos" /></div>
        </div>
      )}

      {total > 1 && (
        <label className="review-sort">Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      )}
      {reviews.slice(0, shown).map((review) => (
        <article key={review.id}>
          <header><Stars rating={review.rating} /><time dateTime={review.createdAt}>{day(review.createdAt)}</time></header>
          <b>{review.name}{review.verified && <small className="verified"><CheckCircle />Verified order</small>}</b>
          {review.title && <h4>{review.title}</h4>}
          <p>{review.review}</p>
          {review.photos.length > 0 && (
            <div className="review-thumbs"><PhotoButtons photos={review.photos} alt={`Photo from ${review.name}`} /></div>
          )}
          {review.reply && <blockquote><b>Games of Gloss replied</b>{review.reply}</blockquote>}
        </article>
      ))}
      {reviews.length > shown && (
        <button type="button" className="glam-btn is-light" onClick={() => setShown((n) => n + PAGE)}>Show more reviews</button>
      )}
      {isWriting && <ReviewForm product={product} onClose={() => setIsWriting(false)} />}
    </section>
  );
};
