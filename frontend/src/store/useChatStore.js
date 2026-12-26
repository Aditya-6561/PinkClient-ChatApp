import { create } from "zustand";
import { io } from "socket.io-client";
import toast from "react-hot-toast";
import { axiosInstance as api } from "../lib/axios";
import { sample } from "../lib/demo";

export const errorText = (err) => err.response?.data?.message || err.message || "Please try again.";
const empty = () => ({
  me: null,
  users: [],
  threads: {},
  active: null,
  typing: {},
  socket: null,
  connected: false,
  loading: false,
  problem: "",
  loadingThread: false,
});
const peerId = (item, me) => (item.senderId === me ? item.receiverId : item.senderId);
const updateUsers = (list, id, changes) => list.map((u) => (u._id === id ? { ...u, ...changes } : u));
let run = 0,
  request = 0,
  threadRequest = 0;
let timers = {};
const later = (key, fn, ms) => {
  clearTimeout(timers[key]);
  timers[key] = setTimeout(() => {
    delete timers[key];
    fn();
  }, ms);
};

export const useChatStore = create((set, get) => ({
  ...empty(),
  close() {
    run++;
    Object.values(timers).forEach(clearTimeout);
    timers = {};
    get().socket?.removeAllListeners().disconnect();
    set(empty());
  },
  begin(me) {
    get().close();
    if (me === "demo") return set({ ...sample(), me, connected: true });
    const socket = io(import.meta.env.DEV ? "http://localhost:5001" : "/", {
      withCredentials: true,
      autoConnect: false,
    });
    set({ me, socket, loading: true });
    socket.on("connect", () => {
      set({ connected: true, typing: {} });
      get().refresh();
      if (get().active) get().open(get().active);
    });
    socket.on("disconnect", () => set({ connected: false, typing: {} }));
    socket.on("connect_error", () => set({ connected: false }));
    socket.on("presence", ({ id, online }) =>
      set((s) => ({ users: updateUsers(s.users, id, { online }) })),
    );
    socket.on("typing", ({ id, active }) => get().indicate(id, active));
    socket.on("contacts", () => get().refresh());
    socket.on("message", (msg) => {
      get().merge(msg);
      if (msg.receiverId === me) {
        get().indicate(msg.senderId, false);
        socket.emit("receipt", { peer: msg.senderId, through: msg._id });
      }
      later("refresh", () => get().refresh(), 120);
    });
    socket.on("receipt", ({ receiverId, senderId, through, read, at }) => {
      const peer = senderId === me ? receiverId : senderId;
      const patch = (m) =>
        m && m.senderId === senderId && m._id <= through
          ? { ...m, deliveredAt: m.deliveredAt || at, readAt: m.readAt || (read ? at : null) }
          : m;
      set((s) => ({
        threads: s.threads[peer] ? { ...s.threads, [peer]: s.threads[peer].map(patch) } : s.threads,
        users: s.users.map((u) =>
          u._id === peer
            ? {
                ...u,
                latest: patch(u.latest),
                unread: read && receiverId === me && u.latest?._id <= through ? 0 : u.unread,
              }
            : u,
        ),
      }));
    });
    socket.connect();
    get().refresh();
  },
  indicate(id, active) {
    set((s) => ({ typing: { ...s.typing, [id]: active } }));
    if (active) later("typing:" + id, () => get().indicate(id, false), 3000);
  },
  type(active) {
    const { socket, active: peer } = get();
    if (socket?.connected && peer) socket.volatile.emit("typing", { peer, active });
  },
  async refresh() {
    const seq = ++request,
      epoch = run;
    try {
      const { data: users } = await api.get("/messages/users");
      if (seq !== request || epoch !== run) return;
      const { me, active, socket } = get();
      set({
        users,
        loading: false,
        problem: "",
        active: users.some((c) => c._id === active) ? active : null,
      });
      for (const { latest, _id } of users) {
        if (latest?.receiverId === me && !latest.deliveredAt && !latest.deletedAt)
          socket?.emit("receipt", { peer: _id, through: latest._id });
      }
    } catch (err) {
      if (seq === request && epoch === run) set({ problem: errorText(err), loading: false });
    }
  },
  async open(id) {
    const seq = ++threadRequest,
      epoch = run;
    const { me, active } = get();
    if (active !== id) get().type(false);
    set({ active: id, loadingThread: false });
    if (!id || me === "demo") return;
    set({ loadingThread: true });
    try {
      const { data } = await api.get("/messages/" + id);
      if (seq !== threadRequest || epoch !== run || get().active !== id) return;
      // Preserve socket events received while this history request was in flight.
      const byId = new Map(data.map((m) => [m._id, m]));
      for (const m of get().threads[id] || []) {
        const old = byId.get(m._id);
        if (!old || m.updatedAt > old.updatedAt) byId.set(m._id, m);
        else if (m.updatedAt === old.updatedAt) {
          old.readAt ||= m.readAt;
          old.deliveredAt ||= m.deliveredAt;
        }
      }
      const rows = [...byId.values()].sort((a, b) => a._id.localeCompare(b._id));
      set((s) => ({ threads: { ...s.threads, [id]: rows } }));
    } catch (err) {
      if (epoch === run && seq === threadRequest) toast.error(errorText(err));
    } finally {
      if (epoch === run && seq === threadRequest) set({ loadingThread: false });
    }
  },
  read(id, through) {
    if (get().active !== id) return;
    set((s) => ({ users: updateUsers(s.users, id, { unread: 0 }) }));
    get().socket?.emit("receipt", { peer: id, through, read: true });
  },
  merge(msg) {
    set((s) => {
      const id = peerId(msg, s.me);
      const list = s.threads[id] || [];
      const index = list.findIndex((m) => m._id === msg._id);
      const old = list[index];
      if (old && old.updatedAt > msg.updatedAt) return {};
      const item = {
        ...msg,
        readAt: msg.readAt || old?.readAt,
        deliveredAt: msg.deliveredAt || old?.deliveredAt,
      };
      const rows = old ? list.map((m) => (m._id === item._id ? item : m)) : [...list, item];
      if (s.me !== "demo" && !old) rows.sort((a, b) => a._id.localeCompare(b._id));
      const users = s.users.map((u) => {
        if (u._id !== id) return u;
        const latest =
          !u.latest || u.latest._id === item._id || u.latest.createdAt < item.createdAt
            ? item
            : u.latest;
        const unread =
          !old && msg.receiverId === s.me && !msg.readAt && !msg.deletedAt ? u.unread + 1 : u.unread;
        return { ...u, latest, unread };
      });
      return { threads: { ...s.threads, [id]: rows }, users };
    });
  },
  async add(email) {
    const { data } = await api.put("/messages/users", { email });
    await get().refresh();
    get().open(data._id);
  },
  async remove(id) {
    if (get().me !== "demo") await api.delete("/messages/users/" + id);
    set((s) => ({
      active: s.active === id ? null : s.active,
      users: s.users.filter((c) => c._id !== id),
    }));
  },
  async send({ text, image, replyTo }) {
    const { me, active, merge } = get();
    const epoch = run;
    if (me !== "demo") {
      const { data } = await api.post("/messages/send/" + active, { text, image, replyTo });
      if (epoch === run) merge(data);
      return;
    }
    const msg = {
      _id: crypto.randomUUID(),
      text,
      image,
      replyTo,
      senderId: me,
      receiverId: active,
      createdAt: new Date().toISOString(),
    };
    merge(msg);
    const patch = (updates) => {
      const current = get().threads[active].find((m) => m._id === msg._id);
      if (!current?.deletedAt) merge({ ...current, ...updates });
    };
    later(msg._id + "deliver", () => patch({ deliveredAt: new Date().toISOString() }), 350);
    if (!get().users.find((u) => u._id === active)?.online) return;
    later(msg._id + "read", () => patch({ readAt: new Date().toISOString() }), 950);
    later(active + "write", () => get().indicate(active, true), 1200);
    later(
      active + "reply",
      () => {
        get().indicate(active, false);
        const replies = ["Sounds good to me! 🙌", "Love that idea 💕", "Haha yes! 😄", "Let’s do it!"];
        const count = get().threads[active].filter((m) => m.senderId === me).length;
        merge({
          _id: crypto.randomUUID(),
          senderId: active,
          receiverId: me,
          createdAt: new Date().toISOString(),
          text: image ? "Love this shot! 📸" : replies[count % replies.length],
        });
      },
      2900,
    );
  },
  async change(msg, kind, value) {
    const epoch = run;
    if (get().me === "demo") {
      const now = new Date().toISOString();
      const reactions = { ...msg.reactions };
      if (value) reactions.demo = value;
      else delete reactions.demo;
      const patch =
        kind === "edit"
          ? { text: value, editedAt: now }
          : kind === "reaction"
            ? { reactions }
            : { text: "", image: null, deletedAt: now, reactions: {}, replyTo: null };
      get().merge({ ...msg, ...patch });
      return;
    }
    const path = "/messages/" + msg._id;
    const { data } = await (kind === "edit"
      ? api.patch(path, { text: value })
      : kind === "reaction"
        ? api.put(path + "/reaction", { emoji: value })
        : api.delete(path));
    if (epoch === run) get().merge(data);
  },
}));
