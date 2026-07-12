import mongoose, { Schema } from "mongoose";

// Shared toJSON transform: expose Mongo's _id as `id` (matching the shape
// the frontend already expects from the old Firestore documents).
const toJSON = {
  virtuals: true,
  versionKey: false,
  transform: (_doc: any, ret: any) => {
    ret.id = ret._id.toString();
    delete ret._id;
    return ret;
  },
};

const TaskSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String },
    completed: { type: Boolean, default: false },
    priority: { type: String, enum: ["low", "medium", "high"], required: true },
    dueDate: { type: String },
    category: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { toJSON }
);

const NoteSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    summary: { type: String },
    tags: { type: [String] },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { toJSON }
);

const ExpenseSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: ["income", "expense"], required: true },
    category: { type: String, required: true },
    date: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  { toJSON }
);

const AutomationRuleSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    triggerEvent: { type: String, required: true },
    actionType: { type: String, required: true },
    actionParams: { type: Schema.Types.Mixed, default: {} },
    isActive: { type: Boolean, default: true },
    createdAt: { type: String, required: true },
  },
  { toJSON }
);

// Avoid "OverwriteModelError" when tsx hot-reloads the server in dev mode.
export const TaskModel = mongoose.models.Task || mongoose.model("Task", TaskSchema);
export const NoteModel = mongoose.models.Note || mongoose.model("Note", NoteSchema);
export const ExpenseModel = mongoose.models.Expense || mongoose.model("Expense", ExpenseSchema);
export const AutomationRuleModel =
  mongoose.models.AutomationRule || mongoose.model("AutomationRule", AutomationRuleSchema);
