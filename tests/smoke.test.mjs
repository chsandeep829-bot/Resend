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
const worker = await readFile(workerPath, "utf8");
const html = await readFile(htmlPath, "utf8");
const login = await readFile(loginPath, "utf8");
const terms = await readFile(termsPath, "utf8");
const privacy = await readFile(privacyPath, "utf8");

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
  assert.match(worker, /url\.pathname === "\/" && !\(await sessionUser\(request, env\)\)/);
});


test("Sendvanta developer and workspace tools are backed by Worker APIs", () => {
  for (const route of ["/api/keys", "/api/domains", "/api/templates", "/api/contacts", "/v1/emails"]) assert.ok(worker.includes(route), "missing route " + route);
  assert.match(worker, /key_hash/);
  assert.match(worker, /revoked_at/);
  assert.match(worker, /sendvanta-verification=/);
  assert.match(worker, /consent_status/);
  assert.match(html, /id="apiKeyName"/);
  assert.match(html, /id="senderDomain"/);
  assert.match(html, /id="templateName"/);
  assert.match(html, /id="contactEmail"/);
  assert.match(html, /info@s-d\.us\.ci/);
});
test("new product migration is additive and deployed before Worker code", async () => {
  const migration = await readFile(new URL("../migrations/0003_api_domains_templates_contacts.sql", import.meta.url), "utf8");
  assert.match(migration, /CREATE TABLE IF NOT EXISTS api_keys/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS sender_domains/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS email_templates/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS contacts/);
});
