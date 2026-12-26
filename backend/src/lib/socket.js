import { Server } from "socket.io";
import http from "node:http";
import express from "express";
import { parse } from "cookie";
import { authenticate } from "../middleware/auth.middleware.js";
import { allowedOrigin, origin } from "./utils.js";
import List from "../models/list.model.js";
import Message from "../models/message.model.js";

export const app = express();
export const server = http.createServer(app);
export const room = (id) => "user:" + id;
export const io = new Server(server, {
  cors: { origin, credentials: true },
  allowRequest: (req, done) => done(null, allowedOrigin(req.headers.origin, req.headers.host)),
});

io.use(async (socket, next) => {
  try {
    const { user, claims } = await authenticate(parse(socket.request.headers.cookie || "").jwt_token);
    socket.data = { id: user.id, session: claims.jti, expires: claims.exp * 1000 };
    next();
  } catch {
    next(new Error("Sign in to connect."));
  }
});

export const online = (id) => Boolean(io.sockets.adapter.rooms.get(room(id))?.size);
async function presence(id) {
  const lists = await List.find({ contacts: id }).select("userId").lean();
  for (const { userId } of lists) io.to(room(userId)).emit("presence", { id, online: online(id) });
}

// Receipts are acknowledged by the receiving browser, never inferred from presence.
async function receipt(id, { peer, through, read }) {
  if (![peer, through].every(validId)) return;
  const now = new Date();
  const query = { receiverId: id, senderId: peer, _id: { $lte: through }, deletedAt: null };
  const delivered = await Message.updateMany(
    { ...query, deliveredAt: null },
    { $set: { deliveredAt: now } },
    { timestamps: false },
  );
  const seen =
    read === true &&
    (await Message.updateMany(
      { ...query, readAt: null },
      { $set: { readAt: now } },
      { timestamps: false },
    ));
  if (delivered.modifiedCount || seen.modifiedCount)
    io.to(room(peer))
      .to(room(id))
      .emit("receipt", { receiverId: id, senderId: peer, through, read: !!seen, at: now });
}
const validId = (id) => typeof id === "string" && /^[0-9a-f]{24}$/.test(id);
const report = () => console.error("A realtime update could not be applied.");
io.on("connection", (socket) => {
  const { id, session, expires } = socket.data;
  const alreadyOnline = online(id);
  socket.join([room(id), "session:" + session]);
  const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expires - Date.now()));
  if (!alreadyOnline) presence(id).catch(report);
  let lastTyping = 0;
  socket.on("typing", async (payload) => {
    const { peer, active } = payload || {};
    if (!validId(peer) || (active && Date.now() - lastTyping < 500)) return;
    lastTyping = active ? Date.now() : 0;
    try {
      if (await List.exists({ userId: id, contacts: peer }))
        socket.to(room(peer)).emit("typing", { id, active: !!active });
    } catch {
      report();
    }
  });
  socket.on("receipt", (data) => receipt(id, data || {}).catch(report));
  socket.on("disconnect", () => {
    clearTimeout(timer);
    if (!online(id)) presence(id).catch(report);
  });
});
