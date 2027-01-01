import mongoose from "mongoose";

const SpinWheelLeadSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      trim: true,
      default: ""
    },
    phoneNumber: {
      type: String,
      required: false,
      default: "",
      trim: true
    },
    // Plain 10-digit number, so +91, 0 and spaces can't be used to spin twice.
    // Missing on leads saved before this limit existed, which the sparse index skips.
    phoneKey: {
      type: String,
      unique: true,
      sparse: true
    },
    email: {
      type: String,
      required: [true, "Email address is required"],
      unique: true,
      trim: true,
      lowercase: true
    },
    // Made by the visitor's browser, so only that browser can ask for this result again
    spinKey: String,
    source: {
      type: String,
      default: "Spin the Wheel"
    },
    result: {
      type: String,
      default: "Better Luck Next Time!"
    },
    condition: {
      type: String,
      default: ""
    },
    // The prize as it was when won, so changing the wheel later never changes a code
    prizeId: String,
    prize: {
      type: { _id: false, kind: String, value: Number, minOrder: Number },
      default: undefined
    },
    // Left unset for losing spins: the sparse unique index skips missing values, not empty ones
    couponCode: {
      type: String,
      unique: true,
      sparse: true
    },
    couponExpiresAt: Date,
    couponRedeemedAt: Date,
    couponOrder: mongoose.Schema.Types.ObjectId,
    consent: {
      type: Boolean,
      default: true
    },
    ipAddress: {
      type: String,
      default: ""
    }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: function (doc, ret) {
        ret.id = ret._id.toString();
        return ret;
      }
    }
  }
);

// Indexes for fast searching and sorting (email already has unique index on field)
SpinWheelLeadSchema.index({ createdAt: -1 });
SpinWheelLeadSchema.index({ phoneNumber: 1 });
SpinWheelLeadSchema.index({ prizeId: 1 });
SpinWheelLeadSchema.index({ result: 1 });

const SpinWheelLead =
  mongoose.models.SpinWheelLead ||
  mongoose.model("SpinWheelLead", SpinWheelLeadSchema);

export default SpinWheelLead;
