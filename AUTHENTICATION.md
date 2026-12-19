# Sendvanta Authentication

Add project-scoped sign-up and sign-in to websites and apps with Sendvanta. Each project has separate identities, provider settings, authorized domains, API keys, and sessions.

**Production base URL:** https://sendvanta.s-d.us.ci

## 1. Create a project

1. Sign in to Sendvanta and open **Authentication → Projects**.
2. Create a project for your application.
3. Enable Email/Password, Google, and/or GitHub.
4. Add your application hostnames under **Authorized domains**. Enter hostnames only, such as app.example.com; do not include protocol, path, port, or wildcard.
5. Create a project key and copy it immediately. The full value is shown only once.
6. Configure OAuth callbacks below before enabling Google or GitHub.

Use separate projects for logically independent apps. Projects can have multiple hostnames and revocable keys.

## 2. OAuth provider setup

Add these callback URLs to your OAuth provider applications:

| Provider | Callback URL |
|---|---|
| Google | https://sendvanta.s-d.us.ci/v1/auth/oauth/google/callback |
| GitHub | https://sendvanta.s-d.us.ci/v1/auth/oauth/github/callback |

Google uses the existing GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET Worker secrets. GitHub uses AUTH_GITHUB_CLIENT_ID and AUTH_GITHUB_CLIENT_SECRET. These secrets must be configured in Sendvanta's deployment environment, never in your app source code.

The redirect URI supplied by your app must use HTTPS and its hostname must exactly match an authorized domain.

## 3. Install and initialize the SDK

The SDK source is public/sendvanta-auth.js. Serve it from your app or bundle it with your build. It uses browser fetch and works with vanilla JavaScript, React, Vue, Svelte, and other browser frameworks.

~~~html
<script type="module">
  import { SendvantaAuth } from "/sendvanta-auth.js";

  const auth = new SendvantaAuth({
    baseUrl: "https://sendvanta.s-d.us.ci",
    apiKey: "sv_auth_YOUR_PROJECT_KEY"
  });

  const result = await auth.signUp({
    email: "person@example.com",
    password: "use-a-strong-password",
    name: "Person"
  });
  console.log(result.user);
</script>
~~~

### Key handling

The current project key is sent by the browser SDK and is therefore visible to application users. Treat it as a **publishable project key, not a password or server secret**. Authorized-domain checks and rate limits are guardrails, but non-browser HTTP clients can forge an Origin header. For higher-assurance deployments, proxy requests through your own backend and keep the project key server-side. Your backend must send an Origin header whose HTTPS hostname is on the project's authorized-domain list. Never expose Sendvanta Email API keys (sv_live_...) in browser code.

## 4. Email/password sign-in

Create an account:

~~~js
const signup = await auth.signUp({
  email: "person@example.com",
  password: "at-least-8-characters",
  name: "Person"
});
~~~

Sign in:

~~~js
const login = await auth.signIn({
  email: "person@example.com",
  password: "at-least-8-characters"
});
~~~

Successful operations return ok, token, token_type (Bearer), expires_at (Unix timestamp), and user (id, email, name). Passwords must be 8–128 characters and are hashed with salted PBKDF2-SHA-256. Attempts are rate-limited.

## 5. Google and GitHub sign-in

~~~js
auth.signInWithGoogle({
  projectId: "YOUR_PROJECT_ID",
  redirectUri: "https://app.example.com/auth/callback"
});

auth.signInWithGitHub({
  projectId: "YOUR_PROJECT_ID",
  redirectUri: "https://app.example.com/auth/callback"
});
~~~

On the callback page, exchange the one-time code:

~~~html
<script type="module">
  import { SendvantaAuth } from "/sendvanta-auth.js";
  const auth = new SendvantaAuth({
    baseUrl: "https://sendvanta.s-d.us.ci",
    apiKey: "sv_auth_YOUR_PROJECT_KEY"
  });
  try {
    const result = await auth.completeOAuthRedirect();
    if (result) console.log("Signed in:", result.user);
  } catch (error) {
    console.error(error.message);
  }
</script>
~~~

The SDK removes the one-time code parameter from the visible URL before exchanging it. Never log or reuse OAuth codes.

## 6. Sessions

The SDK does not silently persist tokens. Choose a session strategy appropriate to your app. For production websites, a backend-managed Secure, HttpOnly, SameSite cookie is preferable to localStorage for long-lived bearer tokens.

~~~js
const session = await auth.getSession(sessionToken);
console.log(session.user, session.expires_at);

await auth.signOut(sessionToken);
~~~

Project sessions currently expire after 30 days. Sign-out revokes the supplied session token.

## 7. REST endpoints

Send HTTPS JSON requests with this header:

~~~http
Authorization: Bearer sv_auth_YOUR_PROJECT_KEY
Content-Type: application/json
~~~

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /v1/auth/signup | Create email/password identity and session |
| POST | /v1/auth/login | Verify credentials and create session |
| POST | /v1/auth/session | Validate session token |
| POST | /v1/auth/logout | Revoke session token |
| GET | /v1/auth/oauth/google?project_id=...&redirect_uri=... | Start Google OAuth |
| GET | /v1/auth/oauth/github?project_id=...&redirect_uri=... | Start GitHub OAuth |
| POST | /v1/auth/oauth/exchange | Exchange one-time OAuth code for session |

OAuth exchange body:

~~~json
{ "code": "svc_ONE_TIME_CODE" }
~~~

## 8. Common errors

| Status | Meaning |
|---|---|
| 400 | Invalid JSON, email, password, or redirect URI |
| 401 | Invalid project key, credentials, OAuth code, or session |
| 403 | Provider disabled or app hostname not authorized |
| 404 | Unknown Authentication endpoint |
| 409 | Email already registered or project/domain/key limit reached |
| 429 | Too many authentication attempts |
| 503 | OAuth provider credentials are not configured |

The SDK exposes error.message, error.status, and error.code. Show a safe user-facing message; do not expose internal exceptions.

## 9. Security and current feature scope

- Identities, sessions, domains, settings, and keys are project-scoped.
- Project keys and session tokens are stored as SHA-256 hashes.
- Passwords use salted PBKDF2-SHA-256. OAuth state and exchange codes are short-lived and single-use.
- Google requires a verified email. GitHub uses a verified primary email.
- Disabling Email/Password does not disable session validation or logout.
- Project Authentication currently supports signup, login, Google/GitHub OAuth, session validation, and logout. It does **not yet** include project-level email verification, password reset, MFA, passkeys, or profile/account-management endpoints.
- If your app needs verification or password-reset messages, use the separate Sendvanta Email API from your backend. Your app must generate, expire, validate, and consume its own one-time tokens.

## 10. Use Authentication and Email together

The two services use separate credentials:

- **Authentication project key (sv_auth_...)**: identifies an Authentication project and is used by the Authentication SDK/API.
- **Email API key (sv_live_...)**: authorizes sending from a Gmail mailbox connected to the Sendvanta workspace owner. Keep it server-side only.

For verification or password-reset emails, call the Email API from your backend. See [Email API documentation](API.md).

## 11. Troubleshooting

1. Confirm the project exists and the provider toggle is enabled.
2. Confirm the exact app hostname is authorized.
3. Use HTTPS (localhost is allowed for email/password development).
4. Confirm the OAuth callback exactly matches the provider console and app redirect URI.
5. Confirm Google/GitHub OAuth secrets are configured in Sendvanta.
6. Confirm the project key belongs to this project and has not been revoked.
7. Check the browser Network panel for HTTP status and JSON error details.
8. Re-run repository tests and inspect the latest deployment workflow before treating a release as production-ready.
