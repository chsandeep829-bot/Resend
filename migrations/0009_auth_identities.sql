-- Project-scoped end-user identities and revocable sessions.
CREATE TABLE IF NOT EXISTS sv_auth_identities (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES sv_auth_projects(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(project_id, email)
);
CREATE INDEX IF NOT EXISTS idx_auth_identities_project ON sv_auth_identities(project_id);
CREATE TABLE IF NOT EXISTS sv_auth_identity_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES sv_auth_projects(id) ON DELETE CASCADE,
  identity_id TEXT NOT NULL REFERENCES sv_auth_identities(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_identity_sessions_identity ON sv_auth_identity_sessions(project_id, identity_id, expires_at);
