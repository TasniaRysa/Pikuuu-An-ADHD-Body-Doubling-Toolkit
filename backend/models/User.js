import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    coinBalance: { type: Number, min: 0, default: 0 },
    diamondBalance: { type: Number, min: 0, default: 0 },
    featureTourCompleted: { type: Boolean, default: false },
    dailyStartTimes: {
      type: [{ type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ }],
      default: [],
      validate: {
        validator: (times) => times.length <= 8 && new Set(times).size === times.length,
        message: "Daily start times must be unique, with no more than 8 times.",
      },
    },
    timezone: { type: String, default: null, maxlength: 100 },
  },
  { timestamps: true },
);

export default mongoose.models.User ?? mongoose.model("User", userSchema);
