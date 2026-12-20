import mongoose from "mongoose";
const { Schema, model } = mongoose;
const timestamps = { timestamps: true };
export const User = model(
  "User",
  new Schema(
    {
      name: String,
      email: { type: String, unique: true },
      passwordHash: { type: String, select: false },
      role: { type: String, enum: ["admin", "member"], default: "member" },
    },
    timestamps,
  ),
);

export const Equipment = model(
  "Equipment",
  new Schema(
    {
      name: String,
      assetId: { type: String, unique: true },
      category: String,
      condition: { type: String, default: "Good" },
      archived: { type: Boolean, default: false },
      busy: { type: Boolean, default: false },
      revision: { type: Number, default: 0 },
    },
    timestamps,
  ),
);

const loanSchema = new Schema(
  {
    equipment: {
      type: Schema.Types.ObjectId,
      ref: "Equipment",
      required: true,
    },
    borrower: { type: Schema.Types.ObjectId, ref: "User", required: true },
    purpose: String,
    days: Number,
    issuedAt: Date,
    dueDate: Date,
    returnedAt: Date,
    returnCondition: String,
    status: {
      type: String,
      enum: ["Pending", "Active", "Rejected", "Returned"],
      default: "Pending",
    },
  },
  timestamps,
);
loanSchema.index(
  { equipment: 1 },
  { unique: true, partialFilterExpression: { status: "Active" } },
);
loanSchema.index(
  { equipment: 1, borrower: 1 },
  { unique: true, partialFilterExpression: { status: "Pending" } },
);
export const Loan = model("Loan", loanSchema);

export async function connect(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([User.init(), Equipment.init(), Loan.init()]);
}
