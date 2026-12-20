import { connect, User } from "./models.js";
import { createApp } from "./app.js";
import bcrypt from "bcryptjs";
const app = createApp(process.env.JWT_SECRET);
await connect(process.env.MONGODB_URI);
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  if (
    process.env.ADMIN_PASSWORD.length < 12 ||
    Buffer.byteLength(process.env.ADMIN_PASSWORD) > 72
  )
    throw Error(
      "Use at least 12 characters and at most 72 bytes for the admin password",
    );
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing && existing.role !== "admin")
    throw Error("Admin email already registered by a member");
  if (!existing)
    await User.create({
      name: "Administrator",
      email,
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12),
      role: "admin",
    });
}
const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log("BorrowBase listening on port", port));
