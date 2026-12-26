import nodemailer from "nodemailer";
import "dotenv/config";

export const mailSender = async (email, title, body) => {
  const key = process.env.BREVO_API_KEY?.trim();
  const sender = process.env.BREVO_SENDER_EMAIL?.trim();
  if (key || sender) {
    if (!key || !sender) throw new Error("Configure both Brevo settings.");
    // Use HTTPS on hosts that restrict outbound SMTP. Never log the body or key.
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": key, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "PinkClient", email: sender },
        to: [{ email }],
        subject: title,
        htmlContent: body,
      }),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("Signup email rejected by Brevo, HTTP", response.status);
      throw new Error("Email provider rejected the request.");
    }
    return "email";
  }

  if (process.env.NODE_ENV === "development" && !process.env.User_nodemailer) {
    console.log("Local signup OTP:", body);
    return "terminal";
  }

  if (!process.env.User_nodemailer || !process.env.Pass_nodemailer)
    throw new Error("Configure an email provider for signup.");
  const transporter = nodemailer.createTransport({
    service: "Gmail",
    auth: {
      user: process.env.User_nodemailer,
      pass: process.env.Pass_nodemailer,
    },
  });

  await transporter.sendMail({
    from: `"PinkClient" <${process.env.MAIL_user || process.env.User_nodemailer}>`,
    to: email,
    subject: title,
    html: body,
  });
  return "email";
};
