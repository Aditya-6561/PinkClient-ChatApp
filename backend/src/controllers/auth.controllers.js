import User from "../models/user.model.js";
import Pending from "../models/pending.model.js";
import bcrypt from "bcryptjs";
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { clean, emailOf, startSession, endSession, fail, upload, person } from "../lib/utils.js";
import { mailSender } from "../lib/mailSender.js";
import { io } from "../lib/socket.js";

const digest = (challenge, code) =>
  createHmac("sha256", process.env.JWT_SECRET)
    .update("signup:" + challenge + ":" + code)
    .digest("hex");

export async function signup({ body }, res) {
  const email = emailOf(body.email),
    fullName = clean(body.fullName);
  if (
    !fullName ||
    fullName.length > 60 ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    fail(400, "Enter a name and a valid email.");
  if (
    typeof body.password !== "string" ||
    body.password.length < 8 ||
    Buffer.byteLength(body.password) > 72
  )
    fail(400, "Use at least 8 characters and at most 72 bytes for your password.");
  if (await User.exists({ email })) fail(409, "That email is registered. Try signing in.");
  const password = await bcrypt.hash(body.password, 12);
  const challenge = randomBytes(24).toString("hex");
  const otp = String(randomInt(100000, 1000000));
  await Pending.findOneAndUpdate(
    { email },
    {
      email,
      fullName,
      password,
      challenge,
      digest: digest(challenge, otp),
      attempts: 0,
      expiresAt: new Date(Date.now() + 300000),
    },
    { upsert: true },
  );
  try {
    const delivery = await mailSender(
      email,
      "PinkClient verification code",
      `<p>Your PinkClient signup code is <strong>${otp}</strong>. It expires in five minutes.</p>`,
    );
    res.json({ challenge, delivery });
  } catch {
    await Pending.deleteOne({ challenge });
    fail(503, "Could not deliver a code. Check email configuration and retry.");
  }
}

export async function otpverification({ body }, res) {
  const challenge = clean(body.challenge);
  const otp = clean(body.otp);
  if (!/^[a-f0-9]{48}$/.test(challenge) || !/^\d{6}$/.test(otp)) fail(400, "Enter your six-digit code.");
  // Consume a valid challenge atomically, even if two requests arrive together.
  const match = { challenge, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } };
  const pending = await Pending.findOneAndDelete({ ...match, digest: digest(challenge, otp) });
  if (!pending) {
    await Pending.updateOne(match, { $inc: { attempts: 1 } });
    fail(400, "Invalid or expired code. Request a new code after five attempts.");
  }
  const { fullName, email, password } = pending;
  const user = await User.create({ fullName, email, password });
  startSession(res.status(201), user);
}

export async function login({ body }, res) {
  const user = await User.findOne({ email: emailOf(body.email) });
  if (
    !user ||
    typeof body.password !== "string" ||
    !(await bcrypt.compare(body.password, user.password))
  )
    fail(401, "Email or password is incorrect.");
  startSession(res, user);
}

export function logout(req, res) {
  endSession(res);
  io.in("session:" + req.claims.jti).disconnectSockets(true);
  res.json({ message: "Signed out." });
}
export function checkAuth(req, res) {
  res.json(person(req.user));
}
export async function updateProfile({ user, body }, res) {
  if (body.fullName !== undefined) {
    const name = clean(body.fullName);
    if (!name || name.length > 60) fail(400, "Choose a name up to 60 characters.");
    user.fullName = name;
  }
  if (body.profilePic) user.profilePic = await upload(body.profilePic);
  await user.save();
  res.json(person(user));
}
