import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { fileURLToPath } from "node:url";
import { app, server } from "./lib/socket.js";
import { prod, origin, allowedOrigin } from "./lib/utils.js";
import { connectDB, databaseReady } from "./lib/db.js";
import auth from "./routes/auth.route.js";
import messages from "./routes/message.route.js";

if (!process.env.JWT_SECRET || !process.env.MONGODB_URI)
  throw new Error("Configure JWT_SECRET and MONGODB_URI.");
if (process.env.TRUST_PROXY_HOPS) app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
app.disable("x-powered-by");
app.use(cors({ origin, credentials: true }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!allowedOrigin(req.get("origin"), req.get("host")))
    return res.status(403).json({ message: "Origin not allowed." });
  next();
});
app.use(express.json({ limit: "3mb" }), cookieParser());
app.get("/api/health", (req, res) => {
  if (!databaseReady()) return res.status(503).json({ status: "unavailable" });
  res.json({ status: "ok" });
});
app.use("/api/auth", auth);
app.use("/api/messages", messages);
app.use("/api", (req, res) => res.status(404).json({ message: "Unknown endpoint." }));
if (prod) {
  const dir = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
  app.use(express.static(dir));
  app.get("*", (req, res) => res.sendFile(dir + "index.html"));
}
app.use((err, req, res, next) => {
  if (err.code === 11000)
    return res.status(409).json({ message: "Already registered. Try signing in." });
  if (err.type === "entity.too.large")
    return res.status(413).json({ message: "Image too large. Choose a file under 2 MB." });
  if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON." });
  if (!err.publicMessage) console.error("Request failed", err.name, err.code);
  res
    .status(err.publicMessage ? err.status : 500)
    .json({ message: err.publicMessage || "Could not complete this request." });
});
await connectDB();
server.listen(Number(process.env.PORT || 5001), () =>
  console.log("PinkClient is listening on", server.address().port),
);
