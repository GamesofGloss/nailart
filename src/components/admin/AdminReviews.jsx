import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCircle, EyeOff, Mail, MessageCircleHeart, Star, Trash2 } from "lucide-react";
import { deleteReviewAdmin, fetchReviewsAdmin, updateReviewAdmin } from "../../services/api.js";
import { ConfirmSheet, Segments, Switch, formatDay } from "./AdminUi.jsx";

const EMPTY = {
  pending: "No new reviews. When a customer writes one, it waits here for you.",
  approved: "Reviews you approve show here and in the shop.",
  hidden: "Reviews you hide are kept here."
};

const ReviewCard = ({ review, fail, notify, onChange, onDelete }) => {
  const [reply, setReply] = useState(review.reply);
  const [isBusy, setIsBusy] = useState(false);

  const save = async (changes, message) => {
    setIsBusy(true);
    try {
      onChange(await updateReviewAdmin(review.id, changes), Boolean(changes.status));
      notify(message, changes.status ? async () => onChange(await updateReviewAdmin(review.id, { status: review.status }), true) : undefined);
    } catch (err) {
      notify(fail(err), undefined, "error");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <article className="panel review-item">
      <header>
        {review.productImage && <img src={review.productImage} alt="" />}
        <div>
          <span className="review-stars" role="img" aria-label={`${review.rating} out of 5 stars`}>
            {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={n <= review.rating ? "is-on" : ""} />)}
          </span>
          <b>{review.productName || "The shop in general"}</b>
          <small>{review.fullName}{review.name !== review.fullName && ` (shown as ${review.name})`} · {formatDay(review.createdAt)}</small>
        </div>
      </header>
      {review.title && <h3>{review.title}</h3>}
      <p>{review.review}</p>
      {review.photos.length > 0 && (
        <div className="review-pics">{review.photos.map((url) => <a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="Customer's photo" /></a>)}</div>
      )}
      <a className="review-mail" href={`mailto:${review.email}`}><Mail />{review.email}</a>

      {review.status === "approved" && (
        <div className="review-switches">
          <div><span>Show on homepage too</span><Switch label="Show on homepage too" checked={review.onHome} disabled={isBusy} onChange={(onHome) => save({ onHome }, onHome ? "Added to the homepage" : "Taken off the homepage")} /></div>
          <div><span>Verified order<small>Only if you matched it to a real order</small></span><Switch label="Verified order" checked={review.verified} disabled={isBusy} onChange={(verified) => save({ verified }, "Saved")} /></div>
          <label>Your reply<textarea rows={2} value={reply} maxLength={500} placeholder="Customers see this below the review" onChange={(e) => setReply(e.target.value)} /></label>
          {reply.trim() !== review.reply && <button type="button" className="btn soft" disabled={isBusy} onClick={() => save({ reply }, reply.trim() ? "Reply saved" : "Reply removed")}>Save reply</button>}
        </div>
      )}

      <footer>
        {review.status !== "approved" && <button type="button" className="btn" disabled={isBusy} onClick={() => save({ status: "approved" }, "Review is now in the shop")}><Check />{review.status === "hidden" ? "Show again" : "Approve"}</button>}
        {review.status !== "hidden" && <button type="button" className="btn soft" disabled={isBusy} onClick={() => save({ status: "hidden" }, "Review hidden")}><EyeOff />Hide</button>}
        <button type="button" className="icon-btn" disabled={isBusy} onClick={onDelete} aria-label={`Delete ${review.fullName}'s review`}><Trash2 /></button>
      </footer>
    </article>
  );
};

/** Reviews customers sent. The ones the shop writes itself are edited on the Homepage screen. */
export const AdminReviews = ({ fail, notify, onEditHomepage }) => {
  const [status, setStatus] = useState("pending");
  const [data, setData] = useState(null); // { status, reviews, counts }
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    try {
      const result = await fetchReviewsAdmin(status);
      setData({ ...result, status });
      setError("");
    } catch (err) {
      setError(fail(err));
    }
  }, [status, fail]);

  // Undo can be tapped after switching lists, so it must reload the one on screen now
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
    load();
  }, [load]);

  const isReady = data?.status === status;
  const label = (id, text) => (data?.counts[id] ? `${text} (${data.counts[id]})` : text);

  return (
    <>
      <header className="page-head">
        <div className="page-title"><h1>Reviews</h1><p>What customers wrote</p></div>
        <button type="button" className="btn soft small" onClick={onEditHomepage}>Homepage reviews</button>
      </header>
      <Segments label="Which reviews" value={status} onChange={setStatus} options={[["pending", label("pending", "New")], ["approved", label("approved", "In shop")], ["hidden", label("hidden", "Hidden")]]} />
      <div className="review-list">
        {error && <div className="notice"><span>{error}</span><button type="button" className="btn soft" onClick={load}>Try again</button></div>}
        {!isReady && !error && <><div className="skeleton-row" /><div className="skeleton-row" /></>}
        {isReady && data.reviews.length === 0 && <div className="review-empty">{status === "approved" ? <CheckCircle /> : <MessageCircleHeart />}<p>{EMPTY[status]}</p></div>}
        {isReady && status === "pending" && data.reviews.length > 0 && <p className="quiet">Nobody sees these until you approve them. Approve honest reviews even when they aren't perfect: a few of those make the rest believable.</p>}
        {isReady && data.reviews.map((review) => (
          <ReviewCard key={review.id} review={review} fail={fail} notify={notify} onDelete={() => setDeleting(review)} onChange={(saved, hasMoved) => {
            if (hasMoved) loadRef.current();
            else setData((prev) => ({ ...prev, reviews: prev.reviews.map((item) => (item.id === saved.id ? saved : item)) }));
          }} />
        ))}
      </div>
      {deleting && (
        <ConfirmSheet
          title="Delete this review?"
          text={`${deleting.fullName}'s review and photos will be gone for good. To only take it off the shop, hide it instead.`}
          action="Delete review"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteReviewAdmin(deleting.id);
            setDeleting(null);
            notify("Review deleted");
            load();
          }}
        />
      )}
    </>
  );
};
