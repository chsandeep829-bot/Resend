import { readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url || !authToken) throw new Error("TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required.");
const client = createClient({ url, authToken });
try {
  const sql = await readFile(new URL("../migrations/0007_turso_sendvanta_isolated.sql", import.meta.url), "utf8");
  await client.executeMultiple(sql);
  const result = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'sv_%' ORDER BY name");
  console.log("Sendvanta isolated Turso tables verified: " + result.rows.length);
  if (result.rows.length < 16) throw new Error("Turso schema verification failed.");
} finally {
  client.close();
}
