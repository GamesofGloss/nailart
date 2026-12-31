import React from "react";
import { Star, CheckCircle, Heart, Plus } from "lucide-react";
import { homeReviews, homeText } from "../data/homeContent.js";
import { EditSpot } from "./EditSpot.jsx";

export const CustomerReviews = ({ siteSettings, onEdit }) => {
  const text = homeText(siteSettings);
  const reviews = homeReviews(siteSettings);

  if (!reviews.length && !onEdit) return null;

  return (
    <section className="py-16 sm:py-24 bg-[#FFF9F5] border-t border-pink-100">
      <div className="container-custom">
        <div data-edit="reviews" className="relative text-center max-w-2xl mx-auto mb-12 sm:mb-16">
          <EditSpot id="reviews" name="Reviews heading" label="Edit text" kind="is-text" onEdit={onEdit} />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-100 text-[#64263C] text-[11px] font-bold uppercase tracking-wider mb-3">
            <Heart className="w-3.5 h-3.5 text-[#D6B477] fill-current" />
            Love Letters From Nail Babes
          </div>
          <h2 className="text-3xl sm:text-5xl font-serif font-bold text-[#64263C] mb-3">
            {text.reviewsTitle}
          </h2>
          <p className="text-xs sm:text-sm text-[#5A5255] font-light">
            {text.reviewsIntro}
          </p>
        </div>

        {onEdit && !reviews.some((rev) => rev.id === "new") && (
          <button type="button" className="add-review" data-edit="review-new" onClick={() => onEdit("review-new")}>
            <Plus />Add a review
          </button>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              data-edit={`review-${rev.id}`}
              className="relative bg-white p-6 sm:p-7 rounded-3xl border border-pink-200/80 shadow-sm hover:shadow-lg transition-all flex flex-col justify-between"
            >
              <EditSpot id={`review-${rev.id}`} name={`Review by ${rev.name}`} kind="is-card" onEdit={onEdit} />
              <div>
                {/* Product Thumbnail & Set Name */}
                <div className="flex items-center gap-3.5 mb-4 pb-4 border-b border-pink-100">
                  <img
                    src={rev.image}
                    alt={rev.set}
                    style={{ width: "48px", height: "48px", minWidth: "48px", minHeight: "48px" }}
                    className="rounded-xl object-cover border border-pink-200 shrink-0"
                  />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#D6B477] block">
                      {rev.verified ? "Verified Order" : "Customer Review"}
                    </span>
                    <span className="font-serif font-bold text-sm text-[#64263C]">
                      {rev.set}
                    </span>
                  </div>
                </div>

                {/* Star rating */}
                <div className="flex items-center gap-1 text-[#D6B477] mb-3">
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>

                {/* Review Text */}
                <p className="text-xs sm:text-sm text-[#5A5255] leading-relaxed italic mb-6 break-words">
                  "{rev.review}"
                </p>
              </div>

              {/* Author */}
              <div className="flex items-center justify-between text-xs pt-3 border-t border-pink-100">
                <span className="font-bold text-[#242124]">{rev.name}</span>
                <span className="text-[#5A5255] flex items-center gap-1 text-[11px]">
                  {rev.verified && <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />}
                  <span>{rev.city}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
