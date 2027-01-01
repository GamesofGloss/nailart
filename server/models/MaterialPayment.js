import mongoose from "mongoose";

const schema = new mongoose.Schema({
  key: { type: String, unique: true, required: true },
  paidOn: { type: String, required: true },
  amountPaise: { type: Number, required: true, min: 1, max: 100_000_000 },
  note: { type: String, maxlength: 160 }
}, { timestamps: true });

schema.index({ paidOn: -1, createdAt: -1 });
export default mongoose.model("MaterialPayment", schema);
