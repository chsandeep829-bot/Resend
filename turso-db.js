import { createClient } from "@libsql/client/web";

const TABLES = [
  "users", "sessions", "gmail_accounts", "oauth_tokens", "email_logs",
  "api_keys", "system_email_templates", "email_templates", "auth_rate_limits",
  "email_verifications", "email_verification_tokens", "password_credentials",
  "password_reset_tokens", "notifications", "workspace_settings", "contacts",
  "auth_projects", "auth_project_settings", "auth_project_domains", "auth_project_keys",
  "auth_identities", "auth_identity_sessions"
];

export function namespaceSql(sql) {
  let output = sql;
  for (const table of TABLES) {
    const escaped = table.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp("(\\b(?:FROM|JOIN|INTO|UPDATE|REFERENCES|TABLE)\\s+)(?:(?:main)\\.)?"+escaped+"\\b", "gi");
    output = output.replace(pattern, (_, prefix) => prefix + "sv_" + table);
    // Also rewrite qualified column references such as
    // auth_rate_limits.blocked_until in UPSERT expressions.
    const qualifier = new RegExp("\\b" + escaped + "\\.", "gi");
    output = output.replace(qualifier, "sv_" + table + ".");
  }
  return output;
}

export function createTursoDb(env) {
  if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
    throw new Error("Turso database configuration is missing.");
  }
  const client = createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN });
  return {
    prepare(sql) {
      let args = [];
      const statement = {
        bind(...values) { args = values; return statement; },
        toQuery() { return { sql: namespaceSql(sql), args }; },
        async first() {
          const result = await client.execute({ sql: namespaceSql(sql), args });
          if (!result.rows.length) return null;
          const row = result.rows[0];
          return Object.fromEntries(result.columns.map((column, index) => [column, row[index]]));
        },
        async all() {
          const result = await client.execute({ sql: namespaceSql(sql), args });
          const results = result.rows.map(row => Object.fromEntries(result.columns.map((column, index) => [column, row[index]])));
          return { results, success: true, meta: { changes: result.rowsAffected, last_row_id: result.lastInsertRowid } };
        },
        async run() {
          const result = await client.execute({ sql: namespaceSql(sql), args });
          return { success: true, meta: { changes: result.rowsAffected, last_row_id: result.lastInsertRowid } };
        }
      };
      return statement;
    },
    async batch(statements) {
      return client.batch(statements.map(statement => statement.toQuery()), "write");
    },
    close() { client.close(); }
  };
}
