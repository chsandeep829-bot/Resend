-- Shared Sendvanta transactional email templates. These are service-owned templates,
-- separate from per-user editable templates in email_templates.
CREATE TABLE IF NOT EXISTS system_email_templates (
  template_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  html_body TEXT NOT NULL,
  text_body TEXT NOT NULL,
  variables_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT OR IGNORE INTO system_email_templates
(template_key,name,subject,html_body,text_body,variables_json,created_at,updated_at)
VALUES
('confirm_registration','Confirm registration','Confirm your Sendvanta account',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>Welcome to Sendvanta</h1><p>Confirm your email address to activate your account.</p><p><a href="{{verify_url}}" style="display:inline-block;padding:12px 20px;background:#087db5;color:#fff;text-decoration:none;border-radius:8px">Confirm email address</a></p><p>This link expires in 24 hours. If you did not create this account, you can ignore this email.</p><p>— Sendvanta by Sandeep Developments</p></div>',
'Welcome to Sendvanta. Confirm your email address to activate your account: {{verify_url}}\n\nThis link expires in 24 hours. If you did not create this account, ignore this email.',
'["verify_url","user_email"]',unixepoch(),unixepoch()),
('password_reset','Password reset','Reset your Sendvanta password',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>Reset your password</h1><p>We received a request to reset the password for your Sendvanta account.</p><p><a href="{{reset_url}}" style="display:inline-block;padding:12px 20px;background:#087db5;color:#fff;text-decoration:none;border-radius:8px">Choose a new password</a></p><p>This link expires in one hour and can only be used once. If you did not request this, ignore this email.</p><p>— Sendvanta by Sandeep Developments</p></div>',
'We received a request to reset your Sendvanta password. Use this one-time link within one hour: {{reset_url}}\n\nIf you did not request this, ignore this email.',
'["reset_url","user_email"]',unixepoch(),unixepoch()),
('welcome','Welcome','Your Sendvanta account is ready',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>Your account is ready</h1><p>Hi {{user_email}}, your Sendvanta account is verified and ready to use.</p><p><a href="{{dashboard_url}}">Open your Sendvanta workspace</a></p><p>Connect a Gmail mailbox to start sending messages. Each mailbox must be authorized by its owner.</p><p>— Sendvanta by Sandeep Developments</p></div>',
'Your Sendvanta account is verified and ready to use. Open your workspace: {{dashboard_url}}\n\nConnect a Gmail mailbox to start sending. Each mailbox must be authorized by its owner.',
'["user_email","dashboard_url"]',unixepoch(),unixepoch()),
('password_changed','Password changed','Your Sendvanta password was changed',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>Password changed</h1><p>The password for your Sendvanta account was successfully changed.</p><p>If you did not make this change, contact support immediately at <a href="mailto:{{support_email}}">{{support_email}}</a>.</p><p><a href="{{dashboard_url}}">Open Sendvanta</a></p></div>',
'The password for your Sendvanta account was successfully changed. If you did not make this change, contact {{support_email}} immediately. {{dashboard_url}}',
'["support_email","dashboard_url"]',unixepoch(),unixepoch()),
('new_login','New sign-in alert','New sign-in to your Sendvanta account',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>New sign-in</h1><p>A sign-in to your Sendvanta account was recorded at {{signed_in_at}}.</p><p>If this was not you, reset your password and contact <a href="mailto:{{support_email}}">{{support_email}}</a>.</p></div>',
'A sign-in to your Sendvanta account was recorded at {{signed_in_at}}. If this was not you, reset your password and contact {{support_email}}.',
'["signed_in_at","support_email"]',unixepoch(),unixepoch()),
('api_key_created','API key created','A Sendvanta API key was created',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>API key created</h1><p>A new API key named <strong>{{key_name}}</strong> was created for your Sendvanta account.</p><p>The key itself is shown only once in your dashboard. If you did not create it, sign in and revoke it immediately.</p><p><a href="{{dashboard_url}}">Review API keys</a></p></div>',
'A new API key named "{{key_name}}" was created for your Sendvanta account. The key itself is shown only once. If this was not you, sign in and revoke it: {{dashboard_url}}',
'["key_name","dashboard_url"]',unixepoch(),unixepoch()),
('usage_milestone','Sending milestone','Your Sendvanta sending milestone',
'<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#10263a"><h1>{{count}} emails sent</h1><p>Your Gmail mailbox {{mailbox_email}} reached {{count}} successful sends in the rolling 24-hour period.</p><p>Remember that Google quotas may be lower than the app safety cap. Never rotate accounts to bypass provider limits.</p><p><a href="{{dashboard_url}}">Review activity</a></p></div>',
'Your Gmail mailbox {{mailbox_email}} reached {{count}} successful sends in the rolling 24-hour period. Google quotas may be lower than the app safety cap. Review activity: {{dashboard_url}}',
'["count","mailbox_email","dashboard_url"]',unixepoch(),unixepoch());
