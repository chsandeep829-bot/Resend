import test from "node:test";
import assert from "node:assert/strict";
import { namespaceSql } from "../turso-db.js";

test("Sendvanta SQL is isolated in sv_ tables", () => {
  const sql = "SELECT s.user_id,u.email FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id_hash=?";
  assert.equal(namespaceSql(sql), "SELECT s.user_id,u.email FROM sv_sessions s JOIN sv_users u ON u.id=s.user_id WHERE s.id_hash=?");
});

test("all Worker-owned table references are namespaced", () => {
  const sql = [
    "INSERT INTO gmail_accounts(id,user_id) VALUES(?,?)",
    "UPDATE auth_rate_limits SET attempts=attempts+1 WHERE bucket_key=?",
    "DELETE FROM email_verification_tokens WHERE token_hash=?",
    "SELECT * FROM system_email_templates JOIN email_templates ON 1=1",
    "SELECT * FROM workspace_settings LEFT JOIN notifications ON 1=1",
    "SELECT * FROM api_keys JOIN contacts ON 1=1",
    "SELECT * FROM password_credentials JOIN password_reset_tokens ON 1=1",
    "SELECT * FROM email_logs JOIN oauth_tokens ON 1=1",
    "SELECT * FROM email_verifications"
  ].join("; ");
  const result = namespaceSql(sql);
  for (const table of ["gmail_accounts","auth_rate_limits","email_verification_tokens","system_email_templates","email_templates","workspace_settings","notifications","api_keys","contacts","password_credentials","password_reset_tokens","email_logs","oauth_tokens","email_verifications"]) {
    assert.ok(result.includes("sv_" + table), "missing namespace for " + table);
  }
  assert.doesNotMatch(result, /(?:FROM|JOIN|INTO|UPDATE) (?:users|sessions|gmail_accounts|email_logs|api_keys)\b/);
});

test("platform-owned tables are not rewritten", () => {
  const sql = "SELECT * FROM accounts JOIN subscriptions ON 1=1 JOIN projects ON 1=1";
  assert.equal(namespaceSql(sql), sql);
});


test("qualified table column references are namespaced", () => {
  const sql = "INSERT INTO auth_rate_limits(bucket_key,blocked_until) VALUES(?,0) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN auth_rate_limits.blocked_until>? THEN auth_rate_limits.attempts ELSE auth_rate_limits.attempts+1 END RETURNING blocked_until";
  assert.equal(namespaceSql(sql), "INSERT INTO sv_auth_rate_limits(bucket_key,blocked_until) VALUES(?,0) ON CONFLICT(bucket_key) DO UPDATE SET attempts=CASE WHEN sv_auth_rate_limits.blocked_until>? THEN sv_auth_rate_limits.attempts ELSE sv_auth_rate_limits.attempts+1 END RETURNING blocked_until");
});
