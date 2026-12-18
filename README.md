# Sendvanta — by Sandeep Developments

A Cloudflare Workers + Workers Static Assets application. The dashboard UI is served from `public/`; API requests are handled by `worker.js`; user and email metadata are stored in Cloudflare D1.

## Implemented

- Google OAuth sign-in with verified Google identity.
- Encrypted Gmail access and refresh tokens.
- Multiple Gmail mailboxes connected to one workspace, with explicit manual mailbox selection.
- Account-specific send history and a 500-successful-send rolling 24-hour application safety cap per mailbox.
- Persistent in-app notifications at 100, 200, 300, 400 and 500 successful sends per mailbox per rolling 24 hours.
- Three-line navigation menu, Ocean Blue responsive dashboard and animated sign-in experience, account management and notification preferences.
- Email activity history and a production health endpoint.

## Branding, sign-in and legal pages

- Product name: **Sendvanta**; publisher label: **Sandeep Developments**.
- Production dashboard uses the Ocean Blue theme; `/login` is the matching animated sign-in page.
- Separate public legal pages: `/terms` and `/privacy`. These are initial product-policy drafts and must be reviewed by qualified counsel before public launch.
- Google OAuth callback remains `https://resend.s-d.us.ci/auth/google/callback`; the production hostname has not been renamed.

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

The following product areas remain disabled/labelled as next phase rather than displaying fake controls:
- API key issuance, hashing, one-time display, rotation and revocation.
- Custom sender-domain verification and DNS checks.
- Template CRUD and safe template-variable rendering.
- Contact/list management, consent records, unsubscribe processing and campaign controls.
- Dedicated email-delivery/bounce webhooks and analytics.

This project should not be described as a complete Resend replacement until these features, provider-policy review, security review and critical end-to-end tests are complete.

## Configuration

- Production domain: `https://resend.s-d.us.ci`
- Google OAuth callback: `https://resend.s-d.us.ci/auth/google/callback`
- Worker secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `TOKEN_ENCRYPTION_KEY`, and `TURNSTILE_SECRET` (required to enable CAPTCHA). Worker variable: `TURNSTILE_SITE_KEY`.
- D1 binding: `DB`, database `resend-db`.
- `TOKEN_ENCRYPTION_KEY` must be 64 hexadecimal characters (32 random bytes). Never paste it into source code, logs or chat.

Google OAuth consent screen currently uses the Google project's configured audience and test-user restrictions. Public availability for Gmail scopes may require Google's verification and publishing process.

## Database migration

The additive multi-mailbox/notification schema is recorded in `migrations/0002_multi_account_notifications.sql`. It was applied to the production D1 database on 2026-12-18. **Do not run that one-time file again against the already-migrated production database.** Legacy single-mailbox tokens remain readable from `oauth_tokens` and are supported while accounts are reconnected into the new table.

For a fresh database, first apply the original base schema documented in the project history, then apply the migration once using the D1 migration workflow appropriate to the target environment. Never apply production migrations without a backup/recovery plan.

## Development and checks

- `npm test` — checks Worker syntax, inline browser script syntax and key UI/API invariants.
- `node --check worker.js` — Worker JavaScript syntax check.
- `npx wrangler deploy --config wrangler.jsonc` — deploy using the configured Cloudflare account.

## Deployment

GitHub Actions deploys on pushes to `main`. Required GitHub Actions secrets are synced to Cloudflare Worker secrets before deployment. The workflow runs smoke tests and verifies `https://resend.s-d.us.ci/api/health` after deployment.
