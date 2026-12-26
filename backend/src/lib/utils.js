import "dotenv/config";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import cloudinary from "./cloudinary.js";

export const prod = process.env.NODE_ENV === "production";
export const origin =
  process.env.CLIENT_ORIGIN ||
  (prod ? process.env.RENDER_EXTERNAL_URL || false : "http://localhost:5173");
export const allowedOrigin = (value, host) =>
  !value || value === origin || (prod && value === "https://" + host);

export function fail(status, message) {
  throw Object.assign(new Error(message), { status, publicMessage: message });
}
export const handler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const cookieOpts = { httpOnly: true, secure: prod, sameSite: "strict", path: "/" };
export function startSession(res, user) {
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
    expiresIn: "7d",
    jwtid: randomUUID(),
    algorithm: "HS256",
  });
  res.cookie("jwt_token", token, { ...cookieOpts, maxAge: 604800000 });
  res.json(person(user));
}
export const endSession = (res) => res.clearCookie("jwt_token", cookieOpts);
export const person = ({ _id, email, fullName, profilePic }) => ({ _id, email, fullName, profilePic });
export const clean = (value) => (typeof value === "string" ? value.trim() : "");
export const emailOf = (value) => clean(value).toLowerCase();

export async function upload(image) {
  const matches =
    typeof image === "string" && image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/);
  if (!matches || Buffer.byteLength(matches[2], "base64") > 2000000)
    fail(400, "Choose a JPG, PNG or WebP under 2 MB.");
  if (!process.env.CLOUDINARY_API_SECRET)
    fail(503, "Image uploads need Cloudinary. Text messages are still available.");
  try {
    const result = await cloudinary.uploader.upload(image, {
      resource_type: "image",
      allowed_formats: ["jpg", "png", "webp"],
      folder: "pinkclient",
    });
    return result.secure_url;
  } catch {
    fail(502, "Image upload failed. Check your image or try again later.");
  }
}
