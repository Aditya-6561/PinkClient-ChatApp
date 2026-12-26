import { Router } from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { handler } from "../lib/utils.js";
import * as chat from "../controllers/message.controller.js";

const router = Router();
router.use(protectRoute);
router.param("id", (req, res, next, id) => {
  if (!/^[a-f0-9]{24}$/.test(id)) return res.status(400).json({ message: "Invalid identifier." });
  next();
});
router.get("/users", handler(chat.contacts));
router.put("/users", handler(chat.addContact));
router.delete("/users/:id", handler(chat.removeContact));
router.get("/:id", handler(chat.history));
router.post("/saved", handler(chat.saved));
router.post("/send/:id", handler(chat.send));
router.patch("/:id", handler(chat.edit));
router.delete("/:id", handler(chat.remove));
router.put("/:id/reaction", handler(chat.react));
export default router;
