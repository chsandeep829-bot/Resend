-- One-time additive migration: multi-mailbox support and persistent send notifications.
-- Production D1 was migrated on 2026-12-18. Do not re-run this file against that database.
CREATE TABLE IF NOT EXISTS gmail_accounts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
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

ALTER TABLE email_logs ADD COLUMN account_id TEXT;
UPDATE email_logs SET account_id = user_id WHERE account_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_gmail_accounts_user
  ON gmail_accounts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_email_logs_account_created
  ON email_logs(account_id, created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  threshold_count INTEGER,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_milestone_unique
  ON notifications(user_id, account_id, threshold_count)
  WHERE kind = 'email_milestone' AND threshold_count IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS workspace_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  selected_account_id TEXT,
  email_milestone_notifications INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
