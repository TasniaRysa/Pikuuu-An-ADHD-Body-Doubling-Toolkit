import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "Task", default: null },
    type: { type: String, enum: ["deadline", "timer", "reminder", "reward"], required: true },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    scheduledAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

notificationSchema.index({ userId: 1, readAt: 1, scheduledAt: 1 });

export default mongoose.models.Notification ?? mongoose.model("Notification", notificationSchema);
