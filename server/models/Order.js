import mongoose from "mongoose";

const schema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  // Existing databases have a unique token index. Keep populating it without exposing it.
  token: { type: String, unique: true, required: true },
  reference: { type: String, unique: true, required: true },
  kind: String,
  status: { type: String, default: "draft" },
  expires: Date,
  items: [mongoose.Schema.Types.Mixed],
  brief: mongoose.Schema.Types.Mixed,
  photos: [{ data: Buffer, mime: String, purpose: String }],
  subtotal: Number,
  total: Number,
  paidAt: Date,
  refundedAt: Date, // the order was cancelled and the customer got the money back
  coupon: mongoose.Schema.Types.Mixed,
  couponPaymentPending: Boolean,
  customer: String,
  finalDate: String,
  followUp: String,
  notes: String,
  quote: Number,
  design: String,
  history: [{ status: String, at: Date }]
}, { timestamps: true, optimisticConcurrency: true });
schema.index({ expires: 1 }, { expireAfterSeconds: 0 });
schema.index({ status: 1, finalDate: 1 });
schema.index({ paidAt: 1 });
export default mongoose.model("Order", schema);
