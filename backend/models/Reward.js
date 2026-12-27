import mongoose from "mongoose";

const rewardSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    type: { type: String, enum: ["coin", "diamond", "crest"], required: true },
    amount: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true, maxlength: 240 },
    earnedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

rewardSchema.index({ userId: 1, earnedAt: -1 });

export default mongoose.models.Reward ?? mongoose.model("Reward", rewardSchema);
