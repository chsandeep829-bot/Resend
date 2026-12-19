import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const workerPath = fileURLToPath(new URL("../worker.js", import.meta.url));
const htmlPath = new URL("../public/index.html", import.meta.url);
const loginPath = new URL("../public/login.html", import.meta.url);
const termsPath = new URL("../public/terms.html", import.meta.url);
const privacyPath = new URL("../public/privacy.html", import.meta.url);
const resetPath = new URL("../public/reset-password.html", import.meta.url);
const verifyPath = new URL("../public/verify-email.html", import.meta.url);
const worker = await readFile(workerPath, "utf8");
const html = await readFile(htmlPath, "utf8");
const login = await readFile(loginPath, "utf8");
const terms = await readFile(termsPath, "utf8");
const privacy = await readFile(privacyPath, "utf8");
const reset = await readFile(resetPath, "utf8");
const verify = await readFile(verifyPath, "utf8");

test("Cloudflare Worker JavaScript parses", () => {
  const result = spawnSync(process.execPath, ["--check", workerPath], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});

test("all inline browser scripts parse", () => {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0, "expected at least one inline browser script");
  for (const script of scripts) assert.doesNotThrow(() => new Function(script[1]));
});

test("mailbox limit and milestone API are present", () => {
  assert.match(worker, /ACCOUNT_DAILY_CAP = 500/);
  assert.match(worker, /MILESTONE_STEP = 100/);
  assert.match(worker, /ACCOUNT_LIMIT_REACHED/);
  assert.ok(worker.includes("/api/accounts"));
  assert.ok(worker.includes("/api/notifications"));
});

test("dashboard and login use an embedded Sendvanta logo and dashboard has a working header sign-out action", () => {
  assert.ok(html.includes('src="data:image/jpeg;base64,'));
  assert.ok(login.includes('src="data:image/jpeg;base64,'));
  assert.ok(html.includes('id="logoutButton"') && html.includes('aria-label="Sign out"') && html.includes('<span>Logout</span>'));
  assert.ok(html.includes("$('logoutButton')?.addEventListener('click',logout)"));
  assert.ok(html.includes("async function logout()") && html.includes("api('/api/logout'"));
});

test("selecting a template auto-generates JSON variables from declared and inline placeholders", () => {
  assert.ok(html.includes("function getTemplateVariableKeys(template,kind)"));
  assert.ok(html.includes("JSON.parse(template.variables_json||'[]')"));
  assert.ok(html.includes("source.matchAll(/{{\\s*([a-zA-Z0-9_]+)\\s*}}/g)"));
  assert.ok(html.includes("function populateTemplateVariables(template,kind)"));
  assert.ok(html.includes("JSON.stringify(values,null,2)"));
  assert.ok(html.includes("populateTemplateVariables(t,kind)"));
  assert.ok(html.includes("Fill these template variables before sending"));
});

test("API documentation explains configuration, auth, templates, errors and provides a full copy control", async () => {
  const apiDocs = await readFile(new URL("../API.md", import.meta.url), "utf8");
  assert.match(apiDocs, /POST \`\/v1\/emails\`/);
  assert.match(apiDocs, /Authorization: Bearer/);
  assert.match(apiDocs, /SENDVANTA_API_KEY/);
  assert.match(apiDocs, /confirm_registration/);
  assert.match(apiDocs, /template_id/);
  assert.match(apiDocs, /500 successful sends/);
  assert.match(apiDocs, /SENDVANTA_API_KEY/);
  assert.match(apiDocs, /reset_url/);
  assert.match(apiDocs, /password_reset/);
  assert.match(apiDocs, /SENDVANTA_API_KEY/);
  assert.match(html, /Configure password reset emails for your application/);
  assert.match(html, /New repository secret/);
  assert.match(html, /process\.env\.SENDVANTA_API_KEY/);

  assert.match(html, /id="apiDocumentation"/);
  assert.match(html, /onclick="copyApiDocumentation\(\)"/);
  assert.match(html, /function copyApiDocumentation\(\)/);
  assert.match(html, /function copyTextToClipboard\(/);
  assert.match(html, /Copy full documentation/);
  assert.ok(html.includes("#apiDocumentation{"));
  assert.ok(html.includes("color:#123247"));
  assert.ok(html.includes("background:#061b2c!important"));
  assert.ok(html.includes("color:#073653"));
});

test("dashboard exposes the Sendvanta Ocean Blue navigation and account controls", () => {
  assert.match(html, /--gold:/);
  assert.match(html, /--black:/);
  assert.match(html, /Sendvanta/);
  assert.match(html, /Ocean Blue theme/);
  assert.match(html, /menuButton/);
  assert.ok(html.includes("/auth/google?mode=connect"));
  assert.ok(html.includes("email_milestone_notifications"));
});

test("login page has a Turnstile-gated Google OAuth entry point", () => {
  assert.match(worker, /\/api\/turnstile\/verify/);
  assert.match(worker, /challenges\.cloudflare\.com\/turnstile\/v0\/siteverify/);
  assert.match(worker, /verification\.action !== "login"/);
  assert.match(worker, /verification\.hostname !== url\.hostname/);
  assert.match(worker, /TURNSTILE_COOKIE/);
  assert.match(login, /Continue with Google/);
  assert.match(login, /turnstile\.render/);
  assert.match(login, /action:'login'/);
  assert.match(login, /__TURNSTILE_SITE_KEY__/);
  const scripts = [...login.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const script of scripts) assert.doesNotThrow(() => new Function(script[1]));
});

test("legal pages are separate and linked", () => {
  assert.match(worker, /url\.pathname === "\/terms"/);
  assert.match(worker, /url\.pathname === "\/privacy"/);
  assert.match(html, /href="\/terms"/);
  assert.match(html, /href="\/privacy"/);
  assert.match(login, /href="\/terms"/);
  assert.match(login, /href="\/privacy"/);
  assert.match(terms, /Terms of Service/);
  assert.match(privacy, /Privacy Policy/);
  assert.match(privacy, /Gmail authorization/);
});

test("premium motion and optional sound controls are present", () => {
  assert.match(html, /Premium depth layer/);
  assert.match(html, /soundButton/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /playInterfaceSound/);
  assert.match(login, /Premium 3D sign-in treatment/);
  assert.match(login, /Sound effects: /);
  assert.match(login, /prefers-reduced-motion/);
});
test("login page remains directly accessible even with an existing session", () => {
  const route = worker.slice(worker.indexOf('if (url.pathname === "/login")'), worker.indexOf('if (url.pathname === "/terms")'));
  assert.match(route, /\/login\.html/);
  assert.doesNotMatch(route, /sessionUser\(request, env\).*Location: "\/"/s);
  assert.match(worker, /url\.pathname === "\/" \|\| url\.pathname === "\/index\.html"/);
});


test("Sendvanta developer and workspace tools are backed by Worker APIs", () => {
  for (const route of ["/api/keys", "/api/templates", "/api/contacts", "/v1/emails"]) assert.ok(worker.includes(route), "missing route " + route);
  assert.match(worker, /key_hash/);
  assert.match(worker, /revoked_at/);
  assert.match(worker, /consent_status/);
  assert.match(html, /id="apiKeyName"/);
  assert.doesNotMatch(html, /data-page="domains"|id="domains"|senderDomain/);
  assert.doesNotMatch(worker, /url\.pathname === "\/api\/domains"/);
  assert.doesNotMatch(html, /fromEmail|FROM EMAIL \(OPTIONAL\)/i);
  assert.match(html, /composeTemplate/);
  assert.match(html, /Copy API example/);
  assert.match(html, /systemTemplateList/);
  assert.match(html, /data-copy-system-template/);
  assert.match(html, /data-copy-user-template/);
  assert.match(html, /border-radius:50%/);
  assert.doesNotMatch(html, /FROM EMAIL|fromEmail/i);
});
test("email/password auth uses verified email, secure password hashes and reset tokens", () => {
  for (const route of ["/api/auth/register", "/api/auth/login", "/api/auth/verify-email", "/api/auth/forgot-password", "/api/auth/reset-password"]) assert.ok(worker.includes(route), "missing route " + route);
  assert.match(worker, /PBKDF2/);
  assert.match(worker, /PASSWORD_ITERATIONS = 100000/);
  assert.match(worker, /PASSWORD_HASH_ROUNDS = 3/);
  assert.match(worker, /pbkdf2-chain-v1/);
  assert.match(worker, /password_reset_tokens/);
  assert.match(worker, /"reset-ip-email:" \+ await sha256\(ip \+ "\|" \+ email\), 5, 300/);
  assert.match(worker, /"reset-email:" \+ await sha256\(email\), 5, 300/);
  assert.match(worker, /email_verifications/);
  assert.match(worker, /auth_rate_limits/);
  assert.match(worker, /SENDVANTA_API_KEY/);
  assert.match(worker, /RESEND_API_KEY/);
  assert.ok(worker.includes("https://api.resend.com/emails"));
  assert.match(worker, /systemEmailConfigured/);
  assert.match(worker, /async function systemEmailReady/);
  assert.match(worker, /transactional_email_ready: mail\.ready/);
  assert.match(worker, /sendSystemEmail\("password_reset"/);
  assert.match(worker, /PASSWORD_HASH_ROUNDS = 3/);
  assert.match(worker, /status IN \('sent','pending'\)/);
  assert.match(worker, /ON CONFLICT\(bucket_key\) DO UPDATE/);
  assert.match(worker, /account_verification_email_configured/);
  assert.match(worker, /password_reset_email_configured/);
  assert.match(worker, /\/api\/system-templates/);
  assert.match(worker, /\/api\/send-template/);
  assert.match(worker, /template_key/);
  assert.doesNotMatch(worker, /fromEmail|body\.from/);
  assert.match(login, /id="email-login"/);
  assert.match(login, /id="create-account"/);
  assert.match(login, /id="forgot-password"/);
  assert.match(login, /id="remember-me"/);
  assert.match(reset, /\/api\/auth\/reset-password/);
  assert.match(verify, /\/api\/auth\/verify-email/);
  for (const page of [reset, verify]) {
    const scripts = [...page.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    for (const script of scripts) assert.doesNotThrow(() => new Function(script[1]));
  }
});
test("Turso migration is additive, isolated, and runs before Worker deployment", async () => {
  const tursoMigration = await readFile(new URL("../migrations/0007_turso_sendvanta_isolated.sql", import.meta.url), "utf8");
  const workflow = await readFile(new URL("../.github/workflows/sync-cloudflare-secrets.yml", import.meta.url), "utf8");
  for (const table of ["sv_users", "sv_sessions", "sv_gmail_accounts", "sv_oauth_tokens", "sv_email_logs", "sv_api_keys", "sv_system_email_templates", "sv_email_templates", "sv_auth_rate_limits", "sv_email_verifications", "sv_email_verification_tokens", "sv_password_credentials", "sv_password_reset_tokens", "sv_notifications", "sv_workspace_settings", "sv_contacts"]) {
    assert.match(tursoMigration, new RegExp("CREATE TABLE IF NOT EXISTS " + table));
  }
  assert.match(tursoMigration, /CREATE TABLE IF NOT EXISTS sv_users/);
  assert.match(tursoMigration, /CREATE TABLE IF NOT EXISTS sv_api_keys/);
  assert.match(workflow, /node scripts\/apply-turso-migration\.mjs/);
  assert.ok(workflow.includes("https://sendvanta.s-d.us.ci/api/health"));
  assert.ok(workflow.includes("SENDVANTA_API_KEY: ${{ secrets.SENDVANTA_API_KEY }}"));
  assert.ok(workflow.includes("upload_secret SENDVANTA_API_KEY"));
  assert.ok(workflow.includes("TURSO_DATABASE_URL"));
  assert.ok(workflow.includes("TURSO_AUTH_TOKEN"));
});

test("tap bubble and sound feedback are enabled across public pages", async () => {
  for (const path of ["index.html","login.html","reset-password.html","verify-email.html","terms.html","privacy.html"]) {
    const page = await readFile(new URL("../public/" + path, import.meta.url), "utf8");
    assert.match(page, /tap-bubble/);
    assert.match(page, /pointerdown/);
    assert.match(page, /AudioContext/);
  }
  const dashboard = await readFile(htmlPath, "utf8");
  assert.match(dashboard, /localStorage.getItem\("sendvanta_sound"\)!=="off"/);
});

test("project Authentication SDK supports Google and GitHub OAuth callbacks", async () => {
  const sdk = await readFile(new URL("../public/sendvanta-auth.js", import.meta.url), "utf8");
  assert.match(sdk, /getOAuthUrl\(provider/);
  assert.match(sdk, /signInWithGoogle/);
  assert.match(sdk, /signInWithGitHub/);
  assert.match(sdk, /exchangeOAuthCode/);
  assert.match(sdk, /completeOAuthRedirect/);
  assert.match(worker, /\/v1\/auth\/oauth\/google\/callback/);
  assert.match(worker, /\/v1\/auth\/oauth\/github\/callback/);
  assert.match(worker, /DELETE FROM auth_oauth_states[\s\S]*RETURNING identity_id/);
  assert.match(worker, /code_hash='processing'/);
  const script = sdk.replace("export class SendvantaAuth", "class SendvantaAuth");
  assert.doesNotThrow(() => new Function(script));
});

test("Email API is grouped under Email settings, not Authentication, and Authentication setup docs exist", async () => {
  const authMenu = html.slice(html.indexOf('id="authenticationMenu"'), html.indexOf('id="emailMenu"'));
  const emailMenu = html.slice(html.indexOf('id="emailMenu"'), html.indexOf('class="notification-panel"'));
  assert.doesNotMatch(authMenu, /data-page="api"|Email API keys/);
  assert.match(emailMenu, /data-page="api">Email API/);
  assert.match(html, /id="settings"[\s\S]*?Manage Email API/);
  assert.match(html, /Authentication setup guide/);
  const authDocs = await readFile(new URL("../AUTHENTICATION.md", import.meta.url), "utf8");
  assert.match(authDocs, /Google and GitHub sign-in/);
  assert.match(authDocs, /\/sendvanta-auth\.js/);
  assert.doesNotMatch(authDocs, /\/assets\/sendvanta-auth\.js/);
  assert.match(authDocs, /publishable project key/);
  assert.match(authDocs, /does \*\*not yet\*\* include project-level email verification/);
  assert.match(authDocs, /Email API key/);
});

test("project Authentication keeps session validation and logout available when password auth is disabled", () => {
  const route = worker.slice(worker.indexOf('if (url.pathname.startsWith("/v1/auth/"))'), worker.indexOf("// Project-scoped Authentication management"));
  assert.match(route, /if \(action === "logout"\)/);
  assert.match(route, /if \(action === "session"\)/);
  assert.match(route, /if \(action !== "signup" && action !== "login"\)/);
  assert.ok(route.indexOf('if (action === "logout")') < route.indexOf('SELECT email_password_enabled FROM auth_project_settings'));
  assert.match(route, /project-auth-ip:/);
  assert.match(route, /project-auth:/);
});

test("Authentication SDK validates configuration and exposes reusable auth operations", async () => {
  const sdk = await readFile(new URL("../public/sendvanta-auth.js", import.meta.url), "utf8");
  for (const method of ["signUp", "signIn", "signInWithGoogle", "signInWithGitHub", "completeOAuthRedirect", "getSession", "signOut"]) {
    assert.match(sdk, new RegExp(method));
  }
  assert.match(sdk, /HTTPS/);
  assert.match(sdk, /error\.status = response.status/);
  const script = sdk.replace("export class SendvantaAuth", "class SendvantaAuth");
  assert.doesNotThrow(() => new Function(script));
});
