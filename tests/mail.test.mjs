import assert from "node:assert/strict";
import { test } from "node:test";
import { mailSender } from "../backend/src/lib/mailSender.js";

// These tests exercise production behavior without sending email or using real credentials.
test("production signup email uses HTTPS and never falls back to terminal codes", async (t) => {
  const original = process.env;
  process.env = {
    ...original,
    NODE_ENV: "production",
    BREVO_API_KEY: "test-only",
    BREVO_SENDER_EMAIL: "sender@example.org",
    User_nodemailer: "",
    Pass_nodemailer: "",
  };
  t.after(() => {
    process.env = original;
  });
  const log = t.mock.method(console, "log", () => {});
  const error = t.mock.method(console, "error", () => {});
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ messageId: "test-id" }, { status: 201 }),
  );
  const send = () => mailSender("test@example.org", "Verify", "<p>123456</p>");
  assert.equal(await send(), "email");
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(options.method, "POST");
  assert.equal(options.headers["api-key"], "test-only");
  assert.equal(options.redirect, "error");
  assert.deepEqual(JSON.parse(options.body), {
    sender: { name: "PinkClient", email: "sender@example.org" },
    to: [{ email: "test@example.org" }],
    subject: "Verify",
    htmlContent: "<p>123456</p>",
  });

  request.mock.mockImplementation(async () => new Response("private provider error", { status: 401 }));
  await assert.rejects(send, /provider rejected/);
  assert.deepEqual(error.mock.calls[0].arguments, ["Signup email rejected by Brevo, HTTP", 401]);
  delete process.env.BREVO_SENDER_EMAIL;
  await assert.rejects(send, /both Brevo/);
  delete process.env.BREVO_API_KEY;
  await assert.rejects(send, /email provider/);
  assert.equal(request.mock.callCount(), 2);
  assert.equal(log.mock.callCount(), 0);
});
