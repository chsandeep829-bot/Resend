import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url || !authToken) throw new Error("TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required.");
const client = createClient({ url, authToken });
try {
  const sql = await readFile(new URL("../migrations/0007_turso_sendvanta_isolated.sql", import.meta.url), "utf8");
  await client.executeMultiple(sql);
  const authProjectsSql = await readFile(new URL("../migrations/0008_auth_projects.sql", import.meta.url), "utf8");
  await client.executeMultiple(authProjectsSql);
  const authIdentitiesSql = await readFile(new URL("../migrations/0009_auth_identities.sql", import.meta.url), "utf8");
  await client.executeMultiple(authIdentitiesSql);
  const authOAuthSql = await readFile(new URL("../migrations/0010_auth_oauth_states.sql", import.meta.url), "utf8");
  await client.executeMultiple(authOAuthSql);
  const rateLimitColumns = await client.execute("PRAGMA table_info(sv_auth_rate_limits)");
  if (!rateLimitColumns.rows.some((row) => row.name === "blocked_until")) {
    await client.execute("ALTER TABLE sv_auth_rate_limits ADD COLUMN blocked_until INTEGER NOT NULL DEFAULT 0");
    console.log("Added missing sv_auth_rate_limits.blocked_until column.");
  }
  const result = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'sv_%' ORDER BY name");
  console.log("Sendvanta isolated Turso tables verified: " + result.rows.length);
  if (result.rows.length < 16) throw new Error("Turso schema verification failed.");
} finally {
  client.close();
}
