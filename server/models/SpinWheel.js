import mongoose from "mongoose";

// One document: the wheel as the admin last saved them, checked in services/wheel.js
const SpinWheelSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    version: { type: Number, default: 1 }, // goes up on every save, so two admins can't undo each other
    sections: Number,
    lossName: String,
    prizes: { type: [mongoose.Schema.Types.Mixed], default: [] }
  },
  { timestamps: true }
);

export default mongoose.models.SpinWheel || mongoose.model("SpinWheel", SpinWheelSchema);
