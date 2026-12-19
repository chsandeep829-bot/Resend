-- Short-lived, single-use OAuth state and authorization codes for project sign-in.
CREATE TABLE IF NOT EXISTS sv_auth_oauth_states (
  state_hash TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES sv_auth_projects(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK(provider IN ('github','google')),
  redirect_uri TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  code_hash TEXT,
  identity_id TEXT REFERENCES sv_auth_identities(id) ON DELETE CASCADE,
  code_expires_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_auth_oauth_states_expiry ON sv_auth_oauth_states(expires_at);
