import test from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { connect, User, Equipment, Loan } from "./models.js";
import { createApp } from "./app.js";
import { once } from "node:events";

test("Member and admin lifecycle against MongoDB", async (t) => {
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  t.after(async () => {
    await mongoose.disconnect();
    await db.stop();
  });
  await connect(db.getUri("testing"));
  const server = createApp("test".repeat(10)).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  function client() {
    let cookie = "";
    return async (path, body, status = 200, method = body ? "POST" : "GET") => {
      const res = await fetch(
        "http://127.0.0.1:" + server.address().port + "/api/" + path,
        {
          method,
          headers: { cookie, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
      const data = await res.json();
      if (status) assert.equal(res.status, status, JSON.stringify(data));
      return status ? data : res.status;
    };
  }
  const admin = client(),
    a = client(),
    b = client();
  await a("workspace", undefined, 401);
  for (const [i, call] of [admin, a, b].entries()) {
    const email = i + "@example.org",
      password = "password1";
    await call(
      "register",
      { name: "Test", email, password, role: "admin" },
      201,
    );
    if (i === 0) await User.updateOne({ email }, { role: "admin" });
    await call("login", { email, password });
  }
  const asset = {
    name: "Camera",
    assetId: "C1",
    category: "Media",
    condition: "Good",
  };
  await a("equipment", asset, 403);
  await t.test(
    "registration ignores privileged fields and never returns password hashes",
    async () => {
      const { user } = await a("workspace");
      assert.equal(user.role, "member");
      assert.equal("passwordHash" in user, false);
      await a("login", { email: user.email, password: "wrong-password" }, 401);
      await a(
        "register",
        { email: " 1@EXAMPLE.ORG ", password: "password1", name: "Other" },
        409,
      );
    },
  );
  const { _id: equipment } = await admin("equipment", asset, 201);
  await admin("equipment", asset, 409);
  const req = { equipment, purpose: "Photography", days: 2 };
  await a("loans", { ...req, days: -1 }, 400);
  const first = await a("loans", req, 201);
  await t.test(
    "invalid requests cannot change inventory or issue a pending loan",
    async () => {
      await admin("equipment", { ...asset, name: "two\nlines" }, 400);
      await a("loans", { ...req, days: 31 }, 400);
      await a("loans", { ...req, purpose: "  " }, 400);
      await a("loans", { ...req, equipment: "invalid" }, 400);
      await admin(
        "loans/" + first._id,
        { action: "approve", days: 90 },
        400,
        "PATCH",
      );
      await admin(
        "loans/" + first._id,
        { action: "return", condition: "Good" },
        409,
        "PATCH",
      );
      assert.equal((await Loan.findById(first._id)).status, "Pending");
      assert.equal((await Equipment.findById(equipment)).busy, false);
    },
  );
  await a("loans", req, 409);
  assert.equal((await b("workspace")).loans.length, 0);
  const second = await b("loans", req, 201);
  await t.test(
    "members see only their own request even for the same asset",
    async () => {
      for (const [client, own] of [
        [a, first],
        [b, second],
      ]) {
        const { loans, user } = await client("workspace");
        assert.deepEqual(
          loans.map((loan) => loan._id),
          [own._id],
        );
        assert.equal(loans[0].borrower._id, user._id);
      }
    },
  );
  await admin("equipment/" + equipment, { archived: true }, 409, "PATCH");
  await a("loans/" + first._id, { action: "approve" }, 403, "PATCH");
  await t.test(
    "concurrent approvals yield exactly one active loan",
    async () => {
      const codes = await Promise.all(
        [first, second].map((l) =>
          admin("loans/" + l._id, { action: "approve" }, 0, "PATCH"),
        ),
      );
      assert.deepEqual([...codes].sort(), [200, 409]);
      for (const [index, loan] of [first, second].entries()) {
        const stored = await Loan.findById(loan._id);
        assert.equal(
          stored.status,
          codes[index] === 200 ? "Active" : "Rejected",
        );
        assert.equal(stored.borrower.toString(), loan.borrower);
        assert.equal(stored.equipment.toString(), equipment);
        assert.equal(Boolean(stored.issuedAt), codes[index] === 200);
      }
      assert.equal(await Loan.countDocuments({ status: "Active" }), 1);
      assert.equal(await Loan.countDocuments({ status: "Rejected" }), 1);
      assert.equal((await Equipment.findById(equipment)).busy, true);
    },
  );
  const active = await Loan.findOne({ status: "Active" });
  await b("loans", req, 409);
  const path = "loans/" + active.id;
  await t.test(
    "active loans lock the asset and preserve the agreed period",
    async () => {
      assert.equal(active.dueDate - active.issuedAt, 2 * 86400000);
      await admin("equipment/" + equipment, asset, 409, "PATCH");
      await admin(path, { action: "return" }, 400, "PATCH");
      await admin(path, { action: "reject" }, 409, "PATCH");
      assert.equal((await Equipment.findById(equipment)).busy, true);
    },
  );
  const ret = { action: "return", condition: "Needs repair" };
  await admin(path, ret, 200, "PATCH");
  await admin(path, ret, 409, "PATCH");
  await a("loans", req, 409);
  await admin("equipment/" + equipment, asset, 200, "PATCH");
  const fresh = await a("loans", req, 201);
  await admin("loans/" + fresh._id, { action: "reject" }, 200, "PATCH");
  await admin("equipment/" + equipment, { archived: true }, 200, "PATCH");
  assert.equal((await a("workspace")).equipment.length, 0);
  await t.test(
    "archiving cannot leave a pending loan on an archived camera",
    async () => {
      const camera = await admin("equipment", { ...asset, assetId: "C2" }, 201);
      const [requestStatus, archiveStatus] = await Promise.all([
        a("loans", { ...req, equipment: camera._id }, 0),
        admin("equipment/" + camera._id, { archived: true }, 0, "PATCH"),
      ]);
      const stored = await Equipment.findById(camera._id);
      const loans = (await Loan.find({ equipment: camera._id })).map(
        (loan) => loan.status,
      );
      assert.equal(stored.busy, false);
      if (requestStatus === 201) {
        assert.equal(archiveStatus, 409);
        assert.equal(stored.archived, false);
        assert.deepEqual(loans, ["Pending"]);
      } else {
        assert.deepEqual([requestStatus, archiveStatus], [409, 200]);
        assert.equal(stored.archived, true);
        assert.deepEqual(loans, []);
      }
    },
  );
  await a("logout", {});
  await a("workspace", undefined, 401);
});
