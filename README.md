# Resend starter

A small transactional-email dashboard with a **Send test email** button and a server-side SMTP endpoint.

## Important about the connected Gmail plugin

The Gmail connection available inside ChatGPT can send messages on your behalf from this conversation, but it cannot be embedded or called by a standalone website. This app therefore uses server-side SMTP credentials. For a Gmail mailbox, configure Gmail SMTP with an app password (where eligible); for production, prefer a dedicated transactional email provider and verified sending domain.

## Run locally

- Install Node.js 20+
- Run `npm install`
- Copy `.env.example` to `.env` and fill in SMTP settings
- Run `npm run dev`
- Open `http://localhost:3000`

Never commit `.env`, SMTP passwords, or API keys. The test endpoint is rate-limited and sends only a fixed test message. This is a starter, not yet a production multi-tenant Resend clone. Production work includes user accounts, per-project hashed API keys, domain verification, quotas, logs, bounce/complaint processing, abuse controls, and monitoring.
