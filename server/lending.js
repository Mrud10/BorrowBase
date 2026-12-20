import mongoose from "mongoose";
import { Equipment, Loan } from "./models.js";

export function fail(status, message) {
  throw Object.assign(new Error(message), { httpStatus: status });
}

export const transaction = (fn) => mongoose.connection.transaction(fn);

export async function requestLoan(input, borrower) {
  return transaction(async (session) => {
    // Write the asset to serialize new requests against approval and archival.
    const asset = await Equipment.findOneAndUpdate(
      {
        _id: input.equipment,
        archived: false,
        busy: false,
        condition: { $ne: "Needs repair" },
      },
      { $inc: { revision: 1 } },
      { session },
    );
    if (!asset) fail(409, "This item is unavailable.");
    const [loan] = await Loan.create([{ ...input, borrower }], { session });
    return loan;
  });
}

export async function transition(id, action, condition) {
  return transaction(async (session) => {
    const loan = await Loan.findById(id).session(session);
    if (!loan) fail(404, "Loan not found.");
    const returning = action === "return";
    if (loan.status !== (returning ? "Active" : "Pending"))
      fail(409, "This loan has already changed.");
    const now = new Date();
    if (action === "approve") {
      const asset = await Equipment.findOneAndUpdate(
        {
          _id: loan.equipment,
          busy: false,
          archived: false,
          condition: { $ne: "Needs repair" },
        },
        { busy: true },
        { session },
      );
      if (!asset) fail(409, "This item is unavailable.");
      loan.status = "Active";
      loan.issuedAt = now;
      loan.dueDate = new Date(+now + loan.days * 86400000);
      await Loan.updateMany(
        { equipment: loan.equipment, _id: { $ne: id }, status: "Pending" },
        { status: "Rejected" },
        { session },
      );
    } else if (returning) {
      await Equipment.updateOne(
        { _id: loan.equipment },
        { busy: false, condition },
        { session },
      );
      loan.status = "Returned";
      loan.returnedAt = now;
      loan.returnCondition = condition;
    } else loan.status = "Rejected";
    return loan.save({ session });
  });
}

export async function updateAsset(id, changes) {
  return transaction(async (session) => {
    const asset = await Equipment.findOneAndUpdate(
      { _id: id, busy: false, archived: false },
      changes,
      { session, returnDocument: "after" },
    );
    if (!asset) fail(409, "Only available or repair items can be edited.");
    if (
      (asset.archived || asset.condition === "Needs repair") &&
      (await Loan.exists({ equipment: id, status: "Pending" }).session(session))
    )
      fail(409, "Resolve pending requests first.");
    return asset;
  });
}
