# Resend-style email API

A Cloudflare Workers + Workers Static Assets application. The dashboard UI is served from `public/`; API requests are handled by `worker.js`.

## Current status
- Dashboard shell and navigation
- Worker health endpoint
- Email sending endpoint returns a safe setup-required response until Gmail OAuth, persistent token storage, and database-backed authentication are configured
- API keys, logs, domains, templates, and contacts are UI scaffolding only at this stage

## Deploy
This repository is configured for Wrangler with `wrangler.jsonc`. Configure D1 bindings and Worker secrets before enabling OAuth or sending email. Never commit OAuth client secrets, session secrets, refresh tokens, or API keys.

## Required production configuration
- Google OAuth redirect URI: `https://resend.s-d.us.ci/auth/google/callback`
- Worker secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, and a token-encryption key
- D1 database for users, encrypted provider tokens, sessions, API-key hashes, email logs, and usage counters
