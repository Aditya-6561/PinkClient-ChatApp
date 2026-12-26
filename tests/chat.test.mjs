import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";

const { io } = createRequire(new URL("../frontend/package.json", import.meta.url))("socket.io-client");
const mongoose = createRequire(new URL("../backend/package.json", import.meta.url))("mongoose");

test("PinkClient end-to-end with MongoDB and authenticated sockets", { timeout: 55000 }, async (t) => {
  const tag = randomBytes(8).toString("hex");
  const mongoPort = Number(process.env.TEST_MONGO_PORT || 27017);
  assert.ok(Number.isInteger(mongoPort) && mongoPort > 0 && mongoPort < 65536);
  const uri = "mongodb://127.0.0.1:" + mongoPort + "/pink_test_" + tag;
  const server = spawn(process.execPath, ["src/index.js"], {
    cwd: new URL("../backend/", import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: "development",
      MONGODB_URI: uri,
      PORT: "0",
      JWT_SECRET: randomBytes(32).toString("hex"),
      User_nodemailer: "",
      Pass_nodemailer: "",
      BREVO_API_KEY: "",
      BREVO_SENDER_EMAIL: "",
    },
  });
  const clients = [];
  t.after(async () => {
    clients.forEach((s) => s.disconnect());
    server.kill();
    // Only clean up this run's isolated local database.
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  let output = "";
  server.stdout.on("data", (chunk) => {
    output += chunk;
  });
  server.stderr.on("data", (chunk) => {
    process.stderr.write(chunk);
  });
  for (let i = 0; i < 150 && !output.includes("listening on"); i++) await sleep(100);
  const port = output.match(/listening on (\d+)/)?.[1];
  assert.ok(port, "Start local MongoDB before running npm test");
  await mongoose.connect(uri);
  const root = "http://127.0.0.1:" + port;
  async function request(path, { cookie = "", method = "GET", payload, status = 200 } = {}) {
    const r = await fetch(root + "/api/" + path, {
      method,
      headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = r.status === 204 ? null : await r.json();
    assert.equal(r.status, status, JSON.stringify([path, body?.message]));
    return { body, cookie: r.headers.get("set-cookie")?.split(";")[0] };
  }
  function socket(cookie = "") {
    const client = io(root, {
      extraHeaders: { cookie },
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
    });
    clients.push(client);
    return client;
  }
  const event = (client, key) =>
    once(client, key, { signal: AbortSignal.timeout(5000) }).then(([result]) => result);
  const create = async (name) => {
    const email = name + "@example.com";
    const start = output.length;
    const { body } = await request("auth/signup", {
      method: "POST",
      payload: { fullName: name, email, password: "testing-user-47" },
    });
    assert.deepEqual(Object.keys(body).sort(), ["challenge", "delivery"]);
    for (let i = 0; i < 30 && !output.slice(start).includes("strong"); i++) await sleep(10);
    const otp = output.slice(start).match(/<strong>(\d{6})/)[1];
    const payload = { challenge: body.challenge, otp };
    await request("auth/verifyotp", {
      method: "POST",
      payload: { ...payload, otp: "000000" },
      status: 400,
    });
    const user = await request("auth/verifyotp", { method: "POST", payload, status: 201 });
    await request("auth/verifyotp", { method: "POST", payload, status: 400 });
    assert.ok(user.cookie.startsWith("jwt_token="));
    assert.ok(!("password" in user.body));
    return { ...user.body, cookie: user.cookie };
  };

  await request("auth/check", { status: 401 });
  await event(socket(), "connect_error");
  const a = await create("Aria"),
    b = await create("Ben"),
    c = await create("Cal");
  const call = async (user, method, path, payload, status) =>
    (await request("messages/" + path, { cookie: user.cookie, method, payload, status })).body;
  const left = socket(a.cookie);
  await event(left, "connect");
  await call(a, "PUT", "users", { email: b.email });
  const online = event(left, "presence");
  const right = socket(b.cookie);
  await event(right, "connect");
  assert.deepEqual(await online, { id: b._id, online: true });
  const otherTab = socket(b.cookie);
  await event(otherTab, "connect");
  otherTab.disconnect();
  const typing = event(right, "typing");
  left.emit("typing", { peer: b._id, active: true });
  assert.equal((await typing).active, true);
  const received = event(right, "message");
  const msg = await call(a, "POST", "send/" + b._id, { text: "Hello!" }, 201);
  assert.equal((await received)._id, msg._id);
  assert.equal((await call(b, "GET", "users"))[0].unread, 1);
  for (const read of [false, true]) {
    const ack = event(left, "receipt");
    right.emit("receipt", { peer: a._id, through: msg._id, read });
    assert.equal((await ack).read, read);
    const [saved] = await call(b, "GET", a._id);
    assert.ok(saved.deliveredAt);
    assert.equal(!!saved.readAt, read);
  }
  assert.equal((await call(b, "GET", "users"))[0].unread, 0);
  const reply = await call(b, "POST", "send/" + a._id, { replyTo: msg._id, text: "Hey!" }, 201);
  assert.equal(reply.replyTo, msg._id);
  await call(b, "PATCH", msg._id, { text: "no" }, 404);
  await call(b, "DELETE", msg._id, undefined, 404);
  assert.deepEqual(await call(c, "POST", "saved", { ids: [msg._id] }), []);
  await call(c, "PUT", "users", { email: a.email });
  await call(c, "POST", "send/" + a._id, { text: "no", replyTo: msg._id }, 400);
  const edited = await call(a, "PATCH", msg._id, { text: "Edited" });
  assert.ok(edited.editedAt);
  const reaction = await call(b, "PUT", msg._id + "/reaction", { emoji: "🔥" });
  assert.equal(reaction.reactions[b._id], "🔥");
  const tombstone = await call(a, "DELETE", msg._id);
  assert.equal(tombstone.text, "");
  assert.ok(tombstone.deletedAt);
  const logout = event(right, "disconnect");
  await request("auth/logout", { method: "POST", cookie: b.cookie });
  await logout;
  await call(a, "POST", "send/" + b._id, { text: "While offline" }, 201);
  const login = await request("auth/login", {
    method: "POST",
    payload: { email: b.email, password: "testing-user-47" },
  });
  assert.equal((await call(login, "GET", "users"))[0].latest.text, "While offline");
  assert.equal((await call(login, "GET", a._id)).length, 3);
  await call(login, "DELETE", "users/" + a._id, undefined, 204);
  assert.deepEqual(await call(login, "GET", "users"), []);
});
