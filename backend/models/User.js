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
  },
  { timestamps: true },
);

export default mongoose.models.User ?? mongoose.model("User", userSchema);
