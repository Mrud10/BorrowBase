import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { connect, User, Equipment, Loan } from "./models.js";
import { createApp } from "./app.js";
const temporary = process.argv.includes("--temporary");
const dbPath = resolve(".local/demo");
if (!temporary) mkdirSync(dbPath, { recursive: true });
const db = await MongoMemoryReplSet.create({
  instanceOpts: temporary ? [{}] : [{ dbPath, port: 27087 }],
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
await connect(db.getUri("borrowbase"));
if (!(await User.exists({}))) {
  const passwordHash = await bcrypt.hash("borrow-demo", 10);
  const people = await User.insertMany(
    [
      "Avery Chen",
      "Maya Patel",
      "Daniel Kim",
      "Olivia Brooks",
      "Leo Martins",
      "Isla Park",
    ].map((name, i) => ({
      name,
      email:
        (i === 0 ? "admin" : i === 1 ? "member" : "user" + i) + "@demo.test",
      passwordHash,
      role: i ? "member" : "admin",
    })),
  );
  const items = await Equipment.insertMany(
    [
      ["Sony Alpha A7 IV", "Cameras"],
      ["MacBook Pro 14″", "Computers"],
      ["RØDE Wireless GO II", "Audio"],
      ["Epson EB-FH52", "Projection"],
      ["Canon EOS R6", "Cameras"],
      ["iPad Air", "Computers"],
      ["DJI Ronin RS 3", "Accessories"],
      ["Zoom H6", "Audio"],
      ["Sony FE 24–70mm", "Lenses"],
      ["Manfrotto Tripod", "Accessories"],
      ["Dell XPS 13", "Computers"],
      ["JBL Flip 6", "Audio"],
      ["Canon EOS R5", "Cameras"],
      ["BenQ TH685", "Projection"],
      ["Shure SM7B", "Audio"],
      ["Nikon Z6 II", "Cameras"],
      ["Surface Pro 9", "Computers"],
      ["GoPro HERO12", "Cameras"],
    ].map(([name, category], i) => ({
      name,
      category,
      assetId: "EQ-" + (1042 + i),
      busy: i >= 5 && i < 11,
      condition: i === 17 ? "Needs repair" : "Good",
    })),
  );
  const day = 86400000;
  await Loan.insertMany(
    items.slice(0, 15).map((item, i) => ({
      equipment: item._id,
      borrower: people[(i % 5) + 1]._id,
      purpose: [
        "Studio shoot",
        "Design workshop",
        "Podcast recording",
        "Team presentation",
        "Field project",
      ][i % 5],
      days: 7,
      status: i < 5 ? "Pending" : i < 11 ? "Active" : "Returned",
      createdAt: new Date(Date.now() - (i < 5 ? i * 3600000 : (i - 3) * day)),
      issuedAt: i >= 5 ? new Date(Date.now() - (i - 3) * day) : undefined,
      dueDate: i >= 5 ? new Date(Date.now() + (10 - i) * day) : undefined,
      returnedAt: i > 10 ? new Date(Date.now() - (i - 9) * day) : undefined,
    })),
  );
}
const app = createApp(randomBytes(32).toString("hex"), true);
const server = app.listen(temporary ? 0 : 3000, "127.0.0.1", () => {
  const url = "http://127.0.0.1:" + server.address().port;
  console.log("BorrowBase demo", url);
  process.send?.(url);
});
async function shutdown() {
  server.close();
  await mongoose.disconnect();
  await db.stop({ doCleanup: temporary });
  process.disconnect?.();
}
process.once("SIGINT", shutdown);
if (temporary) process.once("message", shutdown);
