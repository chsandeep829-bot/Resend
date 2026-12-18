import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import session from "express-session";
import { google } from "googleapis";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const redirectUri = process.env.GOOGLE_REDIRECT_URI || `http://localhost:${port}/auth/google/callback`;
const oauthConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SESSION_SECRET);
const oauth2 = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  redirectUri
);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "16kb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 30 }));
app.use(session({
  name: "resend.sid",
  secret: process.env.SESSION_SECRET || "development-only-change-this-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 1000 }
}));
app.use(express.static(path.join(here, "public")));

app.get("/api/health", (_req, res) => res.json({
  ok: true,
  gmailConfigured: oauthConfigured,
  gmailConnected: Boolean(_req.session.gmailTokens?.access_token)
}));

app.get("/auth/google", (req, res) => {
  if (!oauthConfigured) return res.status(503).send("Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and SESSION_SECRET on the server first.");
  const state = crypto.randomBytes(24).toString("hex");
  req.session.oauthState = state;
  const url = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/gmail.send"],
    state
  });
  res.redirect(url);
});

app.get("/auth/google/callback", async (req, res) => {
  if (!oauthConfigured) return res.status(503).send("Google OAuth is not configured on the server.");
  if (!req.query.code || !req.query.state || req.query.state !== req.session.oauthState) {
    return res.status(400).send("OAuth state validation failed. Please return to Resend and connect Gmail again.");
  }
  delete req.session.oauthState;
  try {
    const { tokens } = await oauth2.getToken(String(req.query.code));
    req.session.gmailTokens = tokens;
    req.session.save(err => {
      if (err) return res.status(500).send("Could not save the Gmail connection. Please try again.");
      res.redirect("/?gmail=connected");
    });
  } catch (err) {
    console.error("Google OAuth callback failed:", err?.message || "unknown error");
    res.status(502).send("Google authorization failed. Check the OAuth client and redirect URI.");
  }
});

app.post("/auth/google/disconnect", (req, res) => {
  delete req.session.gmailTokens;
  res.json({ ok: true });
});

app.post("/api/test-email", async (req, res) => {
  const to = typeof req.body?.to === "string" ? req.body.to.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return res.status(400).json({ error: "Enter a valid recipient email address." });
  }
  if (!req.session.gmailTokens?.access_token) {
    return res.status(401).json({ error: "Connect Gmail first." });
  }
  try {
    oauth2.setCredentials(req.session.gmailTokens);
    const gmail = google.gmail({ version: "v1", auth: oauth2 });
    const subject = "Your Resend test email";
    const body = "Success! Your Resend Gmail API integration is working.";
    const mime = [
      `To: ${to}`,
      `From: me`,
      `Subject: ${subject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: 7bit",
      "",
      body
    ].join("\r\n");
    const raw = Buffer.from(mime).toString("base64url");
    const result = await gmail.users.messages.send({ userId: "me", requestBody: { raw } });
    req.session.gmailTokens = oauth2.credentials;
    res.json({ ok: true, messageId: result.data.id });
  } catch (err) {
    console.error("Gmail API send failed:", err?.message || "unknown error");
    if (err?.response?.status === 401) return res.status(401).json({ error: "Gmail authorization expired. Disconnect and connect Gmail again." });
    res.status(502).json({ error: "Gmail could not send the email. Check OAuth permissions and Gmail API access." });
  }
});

app.listen(port, () => console.log(`Resend running at http://localhost:${port}`));
