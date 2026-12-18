-- Sendvanta's isolated Turso schema. All tables are prefixed sv_ so existing
-- platform tables and user data remain untouched. Safe to re-run.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sv_users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS sv_users_email_lower ON sv_users(lower(email));

CREATE TABLE IF NOT EXISTS sv_sessions (
  id_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sv_sessions_user ON sv_sessions(user_id, expires_at);

CREATE TABLE IF NOT EXISTS sv_gmail_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  google_sub TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT,
  access_expires_at INTEGER NOT NULL,
  scope TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, google_sub)
);
CREATE INDEX IF NOT EXISTS sv_gmail_accounts_user ON sv_gmail_accounts(user_id, created_at);

CREATE TABLE IF NOT EXISTS sv_oauth_tokens (
  user_id TEXT PRIMARY KEY REFERENCES sv_users(id) ON DELETE CASCADE,
  google_sub TEXT,
  encrypted_access_token TEXT,
  encrypted_refresh_token TEXT,
  access_expires_at INTEGER NOT NULL DEFAULT 0,
  scope TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sv_email_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_message_id TEXT,
  error TEXT,
  created_at INTEGER NOT NULL,
  account_id TEXT
);
CREATE INDEX IF NOT EXISTS sv_email_logs_user_created ON sv_email_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sv_email_logs_account_created ON sv_email_logs(user_id, account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sv_api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  last_used_at INTEGER,
  revoked_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sv_api_keys_user_created ON sv_api_keys(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sv_system_email_templates (
  template_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  html_body TEXT NOT NULL,
  text_body TEXT NOT NULL,
  variables_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sv_email_templates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sv_templates_user ON sv_email_templates(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS sv_auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  window_started_at INTEGER NOT NULL,
  blocked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sv_email_verifications (
  user_id TEXT PRIMARY KEY REFERENCES sv_users(id) ON DELETE CASCADE,
  verified_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sv_email_verification_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS sv_email_verification_user ON sv_email_verification_tokens(user_id, expires_at);

CREATE TABLE IF NOT EXISTS sv_password_credentials (
  user_id TEXT PRIMARY KEY REFERENCES sv_users(id) ON DELETE CASCADE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sv_password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS sv_password_reset_user ON sv_password_reset_tokens(user_id, expires_at);

CREATE TABLE IF NOT EXISTS sv_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  account_id TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  threshold_count INTEGER,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS sv_notifications_milestone_unique ON sv_notifications(user_id, account_id, threshold_count)
  WHERE kind = 'email_milestone' AND threshold_count IS NOT NULL;
CREATE INDEX IF NOT EXISTS sv_notifications_user_created ON sv_notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sv_workspace_settings (
  user_id TEXT PRIMARY KEY REFERENCES sv_users(id) ON DELETE CASCADE,
  selected_account_id TEXT,
  email_milestone_notifications INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sv_contacts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES sv_users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  consent_status TEXT NOT NULL DEFAULT 'unknown' CHECK(consent_status IN ('unknown','subscribed','unsubscribed')),
  source TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(user_id, email)
);
CREATE INDEX IF NOT EXISTS sv_contacts_user ON sv_contacts(user_id, created_at DESC);

INSERT OR IGNORE INTO sv_system_email_templates
(template_key,name,subject,html_body,text_body,variables_json,created_at,updated_at)
VALUES
('confirm_registration','Confirm registration','Confirm your Sendvanta account',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>Welcome to Sendvanta</h1><p>Confirm your email address to activate your account.</p><p><a href="{{verify_url}}" style="display:inline-block;padding:12px 20px;background:#087db5;color:#fff;text-decoration:none;border-radius:8px">Confirm email address</a></p><p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p><p>— Sendvanta</p></div>',
'Welcome to Sendvanta. Confirm your email address: {{verify_url}}','["verify_url","user_email"]',unixepoch(),unixepoch()),
('password_reset','Password reset','Reset your Sendvanta password',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>Reset your password</h1><p>Use this one-time link within one hour:</p><p><a href="{{reset_url}}">Reset password</a></p></div>',
'Reset your Sendvanta password: {{reset_url}}','["reset_url","user_email"]',unixepoch(),unixepoch()),
('welcome','Welcome','Your Sendvanta account is ready',
'<div><h1>Your account is ready</h1><p>Hi {{user_email}}, your Sendvanta account is verified.</p><a href="{{dashboard_url}}">Open workspace</a></div>',
'Your Sendvanta account is ready: {{dashboard_url}}','["user_email","dashboard_url"]',unixepoch(),unixepoch()),
('password_changed','Password changed','Your Sendvanta password was changed',
'<div><h1>Password changed</h1><p>If this was not you, contact {{support_email}}.</p><a href="{{dashboard_url}}">Open Sendvanta</a></div>',
'Your password was changed. Contact {{support_email}} if this was not you.','["support_email","dashboard_url"]',unixepoch(),unixepoch()),
('new_login','New sign-in alert','New sign-in to your Sendvanta account',
'<div><h1>New sign-in</h1><p>Sign-in recorded at {{signed_in_at}}.</p><p>Contact {{support_email}} if this was not you.</p></div>',
'New sign-in at {{signed_in_at}}. Contact {{support_email}} if this was not you.','["signed_in_at","support_email"]',unixepoch(),unixepoch()),
('api_key_created','API key created','A Sendvanta API key was created',
'<div><h1>API key created</h1><p>{{key_name}} was created. Review it at {{dashboard_url}}.</p></div>',
'API key "{{key_name}}" was created. Review: {{dashboard_url}}','["key_name","dashboard_url"]',unixepoch(),unixepoch()),
('usage_milestone','Sending milestone','Your Sendvanta sending milestone',
'<div><h1>{{count}} emails sent</h1><p>{{mailbox_email}} reached {{count}} successful sends.</p><a href="{{dashboard_url}}">Review activity</a></div>',
'{{mailbox_email}} reached {{count}} successful sends. Review: {{dashboard_url}}','["count","mailbox_email","dashboard_url"]',unixepoch(),unixepoch());
