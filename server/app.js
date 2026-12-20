import express from "express";
import cookies from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User, Loan, Equipment } from "./models.js";
import { requestLoan, transition, updateAsset, fail } from "./lending.js";

const field = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .regex(/^[^\x00-\x1F\x7F]+$/, "Enter a single line of text.");
const id = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid identifier");
const credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z
    .string()
    .min(8)
    .max(72)
    .refine((p) => Buffer.byteLength(p) <= 72, "Password exceeds 72 bytes"),
});
const condition = z.enum(["Excellent", "Good", "Fair", "Needs repair"]);
const equipment = z.strictObject({
  name: field(70),
  assetId: field(32).toUpperCase(),
  category: field(40),
  condition,
});
const request = z.strictObject({
  equipment: id,
  purpose: field(200),
  days: z.number().int().min(1).max(30),
});
const admin = (req, res, next) =>
  req.user.role === "admin"
    ? next()
    : res.status(403).json({ message: "Administrator access required." });

export function createApp(secret, demo = false) {
  if (!secret || secret.length < 32)
    throw Error("Set JWT_SECRET to a random string of at least 32 characters.");
  const app = express();
  const api = express.Router();
  app.use("/api", api);
  api.use(
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (req.method !== "GET" && !req.is("application/json"))
        return res.status(415).json({ message: "Expected JSON." });
      next();
    },
    express.json({ limit: "12kb" }),
    cookies(),
  );
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production" && !demo,
    path: "/",
  };
  api.get("/config", (req, res) => res.json({ demo }));
  api.post("/register", async (req, res) => {
    const { name, email, password } = credentials
      .extend({ name: field(60) })
      .parse(req.body);
    await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    res.status(201).json({ message: "Account created." });
  });
  api.post("/login", async (req, res) => {
    const { email, password } = credentials.parse(req.body);
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      fail(401, "Incorrect email or password.");
    res
      .cookie(
        "session",
        jwt.sign({ sub: user.id }, secret, { expiresIn: "8h" }),
        cookie,
      )
      .json({ name: user.name, role: user.role });
  });
  api.post("/logout", (req, res) =>
    res.clearCookie("session", cookie).json({ ok: true }),
  );
  api.use(async (req, res, next) => {
    let payload;
    try {
      payload = jwt.verify(req.cookies.session, secret);
    } catch {
      fail(401, "Please sign in.");
    }
    req.user = await User.findById(payload.sub);
    if (!req.user) fail(401, "Please sign in.");
    next();
  });
  api.get("/workspace", async (req, res) => {
    const user = req.user;
    const [equipment, loans] = await Promise.all([
      Equipment.find({ archived: false }).sort({ createdAt: -1 }),
      Loan.find(user.role === "admin" ? {} : { borrower: user._id })
        .sort({ updatedAt: -1 })
        .populate("equipment", "name assetId")
        .populate("borrower", "name email"),
    ]);
    res.json({ user, equipment, loans });
  });
  api.post("/equipment", admin, async (req, res) =>
    res.status(201).json(await Equipment.create(equipment.parse(req.body))),
  );
  api.patch("/equipment/:id", admin, async (req, res) => {
    const data = z
      .union([equipment, z.strictObject({ archived: z.literal(true) })])
      .parse(req.body);
    res.json(await updateAsset(id.parse(req.params.id), data));
  });
  api.post("/loans", async (req, res) => {
    if (req.user.role !== "member")
      fail(403, "Sign in as a member to request items.");
    res
      .status(201)
      .json(await requestLoan(request.parse(req.body), req.user._id));
  });
  api.patch("/loans/:id", admin, async (req, res) => {
    const data = z
      .discriminatedUnion("action", [
        z.strictObject({ action: z.literal("return"), condition }),
        z.strictObject({ action: z.enum(["approve", "reject"]) }),
      ])
      .parse(req.body);
    res.json(
      await transition(id.parse(req.params.id), data.action, data.condition),
    );
  });
  api.use((req, res) => res.status(404).json({ message: "Unknown endpoint." }));
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err instanceof z.ZodError) {
      const issue = err.issues[0];
      return res.status(400).json({
        message: [issue.path.join("."), issue.message]
          .filter(Boolean)
          .join(" — "),
      });
    }
    if (err.code === 11000)
      return res
        .status(409)
        .json({
          message: err.keyPattern?.email
            ? "This email is already registered."
            : err.keyPattern?.assetId
              ? "This asset ID is already in use."
              : "A request for this item already exists.",
        });
    if (err.httpStatus)
      return res.status(err.httpStatus).json({ message: err.message });
    if (err.status === 400 || err.status === 413)
      return res
        .status(err.status)
        .json({ message: "Invalid or oversized request." });
    console.error(err);
    res
      .status(500)
      .json({ message: "Unable to complete the operation. Please try again." });
  });
  return app;
}
