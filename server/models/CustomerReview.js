import mongoose from "mongoose";

export const REVIEW_STATUSES = ["pending", "approved", "hidden"];

const CustomerReviewSchema = new mongoose.Schema(
  {
    // Made by the visitor's browser, so sending the same review twice saves it once
    submitKey: { type: String, unique: true, sparse: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: "" },
    review: { type: String, required: true },
    displayName: { type: String, required: true }, // the only name customers see
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    photos: [{ _id: false, url: String, fileId: String }],
    // Empty for a review of the shop itself. Name and photo stay even if the product is deleted.
    productId: { type: String, default: "" },
    productName: { type: String, default: "" },
    productImage: { type: String, default: "" },
    status: { type: String, enum: REVIEW_STATUSES, default: "pending" },
    onHome: { type: Boolean, default: true },
    verified: { type: Boolean, default: false },
    reply: { type: String, default: "" }
  },
  { timestamps: true }
);

CustomerReviewSchema.index({ productId: 1, status: 1, createdAt: -1 });
CustomerReviewSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.CustomerReview || mongoose.model("CustomerReview", CustomerReviewSchema);
