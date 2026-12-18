import "dotenv/config";
import crypto from "node:crypto";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import nodemailer from "nodemailer";

const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "32kb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: "draft-7", legacyHeaders: false }));

const required = ["API_KEY_SHA256", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const expectedKeyHash = process.env.API_KEY_SHA256.trim().toLowerCase();
if (!/^[a-f0-9]{64}$/.test(expectedKeyHash)) {
  console.error("API_KEY_SHA256 must be a 64-character SHA-256 hex digest.");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE).toLowerCase() === "true",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

function requireApiKey(req, res, next) {
  const token = req.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: "Missing bearer API key" });
  const actual = crypto.createHash("sha256").update(token).digest();
  const expected = Buffer.from(expectedKeyHash, "hex");
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return res.status(401).json({ error: "Invalid API key" });
  }
  next();
}

app.get("/health", (_req, res) => res.json({ ok: true, service: "Resend API" }));

app.post("/v1/emails", requireApiKey, async (req, res) => {
  const { from, to, subject, html, text } = req.body ?? {};
  if (!to || !subject || (!html && !text)) {
    return res.status(400).json({ error: "Required fields: to, subject, and html or text" });
  }
  if (typeof to !== "string" || typeof subject !== "string" ||
      (html != null && typeof html !== "string") || (text != null && typeof text !== "string")) {
    return res.status(400).json({ error: "Email fields must be strings" });
  }
  try {
    const result = await transporter.sendMail({
      from: typeof from === "string" ? from : process.env.MAIL_FROM,
      to,
      subject,
      ...(html ? { html } : {}),
      ...(text ? { text } : {}),
    });
    return res.status(202).json({ id: result.messageId, status: "queued" });
  } catch (error) {
    console.error("Email delivery failed:", error?.message || "unknown error");
    return res.status(502).json({ error: "Email delivery failed" });
  }
});

app.use((err, _req, res, _next) => {
  console.error("Request error:", err?.message || "unknown error");
  res.status(400).json({ error: "Invalid request" });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Resend API listening on port ${port}`));