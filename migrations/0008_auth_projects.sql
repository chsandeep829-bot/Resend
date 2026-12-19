-- Project-scoped Authentication configuration and API credentials.
CREATE TABLE IF NOT EXISTS sv_auth_projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_projects_user ON sv_auth_projects(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS sv_auth_project_settings (
  project_id TEXT PRIMARY KEY REFERENCES sv_auth_projects(id) ON DELETE CASCADE,
  google_enabled INTEGER NOT NULL DEFAULT 0 CHECK(google_enabled IN (0,1)),
  email_password_enabled INTEGER NOT NULL DEFAULT 1 CHECK(email_password_enabled IN (0,1)),
  github_enabled INTEGER NOT NULL DEFAULT 0 CHECK(github_enabled IN (0,1)),
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sv_auth_project_domains (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES sv_auth_projects(id) ON DELETE CASCADE,
  domain TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(project_id, domain)
);
CREATE INDEX IF NOT EXISTS idx_auth_project_domains_project ON sv_auth_project_domains(project_id);
CREATE TABLE IF NOT EXISTS sv_auth_project_keys (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES sv_auth_projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_auth_project_keys_project ON sv_auth_project_keys(project_id, created_at DESC);
