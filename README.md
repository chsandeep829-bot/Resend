# Sendvanta — by Sandeep Developments

A Cloudflare Workers + Workers Static Assets application. The dashboard UI is served from `public/`; API requests are handled by `worker.js`; user and email metadata are stored in Cloudflare D1.

## Implemented

- Google OAuth sign-in with verified Google identity.
- Email/password registration and sign-in with verified email ownership, PBKDF2 password hashing, rate limits and secure HttpOnly sessions.
- Single-use, one-hour password reset links delivered through the administrator-configured Resend API.
- Remember Me sessions (14 days) or shorter device sessions (8 hours).
- Encrypted Gmail access and refresh tokens.
- Multiple Gmail mailboxes connected to one workspace, with explicit manual mailbox selection.
- Account-specific send history and a 500-successful-send rolling 24-hour application safety cap per mailbox.
- Persistent in-app notifications at 100, 200, 300, 400 and 500 successful sends per mailbox per rolling 24 hours.
- Three-line navigation menu, Ocean Blue responsive dashboard and animated sign-in experience, account management and notification preferences.
- Email activity history and a production health endpoint.
- Revocable API keys (SHA-256 hashes at rest, one-time secret display) and authenticated `POST /v1/emails` endpoint.
- Optional custom `From` addresses are passed to Gmail; Gmail / Workspace must already authorize the address as a Send mail as alias. No app-level domain verification is required.
- User-owned email template CRUD and contact CRUD with explicit consent status tracking.

## Branding, sign-in and legal pages

- Product name: **Sendvanta**; publisher label: **Sandeep Developments**.
- Production dashboard uses the Ocean Blue theme; `/login` is the matching animated sign-in page.
- Separate public legal pages: `/terms` and `/privacy`. These are initial product-policy drafts and must be reviewed by qualified counsel before public launch.
- Google OAuth callback remains `https://sendvanta.s-d.us.ci/auth/google/callback`; the production hostname has not been renamed.

## Cloudflare Turnstile setup

The login flow verifies Turnstile tokens server-side at Cloudflare Siteverify, checks the `login` action and request hostname, then issues a short-lived signed HttpOnly proof cookie before allowing the existing Google OAuth redirect. The Google OAuth client details and callback are unchanged.

Configure these deployment values after creating a Turnstile widget restricted to `resend.s-d.us.ci`:
- GitHub Actions variable: `TURNSTILE_SITE_KEY` (public site key).
- GitHub Actions secret: `TURNSTILE_SECRET` (private secret; never commit or paste into chat).

If either value is missing, the login page intentionally disables Google sign-in rather than bypassing the robot check. The widget uses action `login`; Siteverify validates the action and hostname.

## Important sending policy

The 500-email value is an application safety cap, **not a statement of Google's quota**. Google may enforce a lower or different limit. The app never automatically rotates mailboxes to bypass provider limits. At 500 successful sends from one mailbox in the rolling 24-hour window, that mailbox is paused by the app and the user is prompted to connect/select another mailbox only when that use complies with Google's terms, quota and anti-abuse policies. Every mailbox must be separately authorized by its owner.

Gmail API sending is not a general-purpose bulk marketing service. Obtain appropriate recipient consent, honor unsubscribes, and do not use connected accounts to evade provider limits.

## Not yet implemented

The following product areas remain out of scope / not yet implemented:
- Built-in shared transactional templates and user-owned plain-text templates can be selected in Compose or sent through the Email API with template variables.
- Contact import/export, list segmentation, consent evidence capture, public unsubscribe pages and campaign controls.
- Dedicated email-delivery/bounce webhooks and analytics.

This project should not be described as a complete Resend replacement until these features, provider-policy review, security review and critical end-to-end tests are complete.

## Product APIs and email authentication

- Dashboard API-key management: `GET/POST /api/keys`, `DELETE /api/keys/:id`. Raw keys are shown once; only SHA-256 hashes are stored.
- Email API: `POST /v1/emails` with `Authorization: Bearer sv_live_...` and JSON `{ "to": "recipient@example.com", "subject": "Hello", "text": "Message" }`. Optional `account_id` selects an already-connected Gmail mailbox. Sender identity is always the selected Gmail mailbox; custom `from` fields are not accepted.
- Domain management: `GET/POST /api/domains`, `POST /api/domains/:id/verify`. Add the generated TXT record at `_sendvanta.<domain>` with value `sendvanta-verification=<token>`.
- User templates: `GET/POST /api/templates`, `DELETE /api/templates/:id`.\n- Shared system templates: `GET /api/system-templates` (session-authenticated). Send one through the dashboard with `POST /api/send-template`, or through `POST /v1/emails` with `template_key` and optional `variables`. The API also accepts a user-owned `template_id` (scoped to the API key owner).\n- Built-in template keys: `confirm_registration`, `password_reset`, `welcome`, `password_changed`, `new_login`, `api_key_created`, `usage_milestone`. Templates support `{{variable_name}}` placeholders. HTML templates are sent as multipart/alternative with a plain-text fallback.
- Contacts: `GET/POST /api/contacts`, `DELETE /api/contacts/:id`. Contact consent defaults to `unknown`; no campaigns are sent from the contact list.
- Leave the optional `From` field blank to send from the selected Gmail account. If a custom address is entered, Gmail must already authorize it as a Send mail as alias.
- Migrations `0003_api_domains_templates_contacts.sql` through `0006_system_email_templates.sql` are additive and are run by the deployment workflow before Worker deployment.

## Configuration

- Production domain: `https://sendvanta.s-d.us.ci`
- Google OAuth callback: `https://sendvanta.s-d.us.ci/auth/google/callback`
- Worker secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `TOKEN_ENCRYPTION_KEY`, `TURNSTILE_SECRET`, and `RESEND_API_KEY`. `RESEND_API_KEY` is the administrator-owned global key used for all password verification and reset emails; users never configure their own key.\n- GitHub Actions variable: `RESEND_FROM_EMAIL` (a sender address/domain already verified in the Resend provider). Worker variable: `TURNSTILE_SITE_KEY`.
- D1 binding: `DB`, database `resend-db`.
- `TOKEN_ENCRYPTION_KEY` must be 64 hexadecimal characters (32 random bytes). Never paste it into source code, logs or chat.

Google OAuth consent screen currently uses the Google project's configured audience and test-user restrictions. Public availability for Gmail scopes may require Google's verification and publishing process.

## Database migration

The additive multi-mailbox/notification schema is recorded in `migrations/0002_multi_account_notifications.sql`. It was applied to the production D1 database on 2026-12-18. **Do not run that one-time file again against the already-migrated production database.** Legacy single-mailbox tokens remain readable from `oauth_tokens` and are supported while accounts are reconnected into the new table. Migrations `0004_email_password_auth.sql` and `0005_email_verification.sql` add password credentials, reset tokens, rate limits and email verification; they are applied by the deployment workflow. Existing domain rows are preserved.

For a fresh database, first apply the original base schema documented in the project history, then apply the migration once using the D1 migration workflow appropriate to the target environment. Never apply production migrations without a backup/recovery plan.

## Development and checks

- `npm test` — checks Worker syntax, inline browser script syntax and key UI/API invariants.
- `node --check worker.js` — Worker JavaScript syntax check.
- `npx wrangler deploy --config wrangler.jsonc` — deploy using the configured Cloudflare account.

## Deployment

GitHub Actions deploys on pushes to `main`. Required GitHub Actions secrets are synced to Cloudflare Worker secrets before deployment. The workflow runs smoke tests and verifies `https://sendvanta.s-d.us.ci/api/health` after deployment.
