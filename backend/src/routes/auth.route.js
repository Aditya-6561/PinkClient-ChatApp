import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import * as auth from "../controllers/auth.controllers.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { handler } from "../lib/utils.js";

const router = Router();
const limit = (max) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many attempts. Try again in 15 minutes." },
  });
router.post("/signup", limit(10), handler(auth.signup));
router.post("/verifyotp", limit(40), handler(auth.otpverification));
router.post("/login", limit(30), handler(auth.login));
router.post("/logout", protectRoute, handler(auth.logout));
router.put("/updateProfile", protectRoute, handler(auth.updateProfile));
router.get("/check", protectRoute, handler(auth.checkAuth));
export default router;
