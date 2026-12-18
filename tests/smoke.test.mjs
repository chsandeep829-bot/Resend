import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const workerPath = fileURLToPath(new URL("../worker.js", import.meta.url));
const htmlPath = new URL("../public/index.html", import.meta.url);
const worker = await readFile(workerPath, "utf8");
const html = await readFile(htmlPath, "utf8");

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

test("dashboard exposes the black-and-gold navigation and account controls", () => {
  assert.match(html, /--gold:/);
  assert.match(html, /--black:/);
  assert.match(html, /menuButton/);
  assert.ok(html.includes("/auth/google?mode=connect"));
  assert.ok(html.includes("email_milestone_notifications"));
});
