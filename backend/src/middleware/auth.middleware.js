import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import { handler, fail } from "../lib/utils.js";

export async function authenticate(token) {
  let claims;
  try {
    claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    fail(401, "Sign in to continue.");
  }
  if (!claims.id || !claims.exp || !claims.jti) fail(401, "Please sign in again.");
  const user = await User.findById(claims.id).select("-password");
  if (!user) fail(401, "Account unavailable.");
  return { user, claims };
}
export const protectRoute = handler(async (req, res, next) => {
  Object.assign(req, await authenticate(req.cookies.jwt_token));
  next();
});
