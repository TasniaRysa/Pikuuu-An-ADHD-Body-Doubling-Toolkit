import mongoose from "mongoose";

const dailyTaskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 240 },
  },
  { timestamps: true },
);

dailyTaskSchema.index({ userId: 1, createdAt: 1 });

export default mongoose.models.DailyTask ?? mongoose.model("DailyTask", dailyTaskSchema);
