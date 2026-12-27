import mongoose from "mongoose";

const stepSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 240 },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: true },
);

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    dailyTaskId: { type: mongoose.Schema.Types.ObjectId, ref: "DailyTask", default: null },
    occurrenceDate: { type: String, match: /^\d{4}-\d{2}-\d{2}$/, default: null },
    deletedAt: { type: Date, default: null },
    title: { type: String, required: true, trim: true, maxlength: 240 },
    priority: { type: String, enum: ["High", "Normal", "Low"], default: "Normal" },
    priorityStars: {
      type: Number,
      min: 1,
      max: 5,
      default() {
        return this.priority === "High" ? 5 : this.priority === "Low" ? 1 : 3;
      },
      validate: Number.isInteger,
    },
    deadline: { type: Date, default: null },
    estimatedMinutes: { type: Number, required: true, min: 1, max: 1440 },
    steps: { type: [stepSchema], default: [] },
    stepsSource: { type: String, enum: ["ai", "manual"] },
    fromLongGoal: { type: Boolean, default: false },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

taskSchema.index({ userId: 1, completed: 1, priorityStars: -1, deadline: 1 });
taskSchema.index({ userId: 1, completedAt: 1 });
taskSchema.index(
  { userId: 1, dailyTaskId: 1, occurrenceDate: 1 },
  { unique: true, partialFilterExpression: { dailyTaskId: { $type: "objectId" } } },
);

export default mongoose.models.Task ?? mongoose.model("Task", taskSchema);
