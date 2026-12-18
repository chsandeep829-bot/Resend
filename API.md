# Sendvanta Email API

**Production base URL:** https://sendvanta.s-d.us.ci  
**Public send endpoint:** `POST /v1/emails` — full URL: `https://sendvanta.s-d.us.ci/v1/emails`

## 1. How the API works

Your backend sends a JSON request to Sendvanta. Sendvanta validates the API key, identifies the Sendvanta user who owns it, chooses a Gmail mailbox already connected by that user, renders an optional template, and sends through the Gmail API.

API keys, connected Gmail mailboxes, and private templates are user-scoped. One user's key cannot access another user's mailboxes or private templates.

## 2. Configure your Sendvanta account

1. Sign in at https://sendvanta.s-d.us.ci.
2. Open **Gmail accounts** and connect a Gmail mailbox. The mailbox owner must complete Google's authorization.
3. Open **API keys**, enter a descriptive name, and select **Create key**.
4. Copy the generated `sv_live_...` key immediately. The full secret is displayed only once; Sendvanta stores its SHA-256 hash.
5. Save it in your backend's secret manager or server environment variable, for example `SENDVANTA_API_KEY`.
6. Never put the key in browser JavaScript, a mobile app bundle, a public repository, a URL, or a client-side environment variable.
7. Optionally create private templates in the dashboard's **Templates** page.

Each Sendvanta user creates their own key and connects their own Gmail mailbox. Do not share one user's key with other users.

## 3. Authentication

Include these HTTP headers:

```http
Authorization: Bearer sv_live_YOUR_API_KEY
Content-Type: application/json
```

Use HTTPS. Do not send the key in a query parameter. If a key is lost or exposed, revoke it in the dashboard and create a replacement.

## 4. Send a regular email

Required JSON properties: `to`, `subject`, and `text` (or `body`).

```bash
curl -X POST "https://sendvanta.s-d.us.ci/v1/emails" \
  -H "Authorization: Bearer $SENDVANTA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "customer@example.com",
    "subject": "Your order is confirmed",
    "text": "Thank you for your order."
  }'
```

Validation: recipient must be a valid email address; subject is limited to 200 characters; message is limited to 20,000 characters.

## 5. Send using a built-in system template

Send `template_key` and a `variables` object instead of `subject` and `text`:

```json
{
  "to": "customer@example.com",
  "template_key": "welcome",
  "variables": {
    "user_email": "customer@example.com",
    "dashboard_url": "https://sendvanta.s-d.us.ci"
  }
}
```

Available built-in templates and required variables:

| Template key | Required variables |
|---|---|
| `confirm_registration` | `verify_url`, `user_email` |
| `password_reset` | `reset_url`, `user_email` |
| `welcome` | `user_email`, `dashboard_url` |
| `password_changed` | `support_email`, `dashboard_url` |
| `new_login` | `signed_in_at`, `support_email` |
| `api_key_created` | `key_name`, `dashboard_url` |
| `usage_milestone` | `count`, `mailbox_email`, `dashboard_url` |

All required placeholders must be present. Authentication and account transactional emails are normally sent automatically by Sendvanta. Do not invent or reuse another user's one-time verification or password-reset token.

## 6. Send using a private template

Create a private template under **Templates** in the dashboard. Add placeholders such as `{{name}}` to the subject or body. Send with the template ID:

```json
{
  "to": "customer@example.com",
  "template_id": "YOUR_PRIVATE_TEMPLATE_ID",
  "variables": {
    "name": "Alex"
  }
}
```

The template must belong to the same Sendvanta user who owns the API key. Missing variables return HTTP 400. Values inserted into HTML templates are HTML-escaped.

## 7. Select a connected Gmail mailbox

The optional `account_id` selects a mailbox connected to the API key owner. If omitted, Sendvanta uses that user's selected/default connected Gmail mailbox.

```json
{
  "to": "customer@example.com",
  "subject": "Hello",
  "text": "Message from Sendvanta.",
  "account_id": "YOUR_CONNECTED_GMAIL_ACCOUNT_ID"
}
```

The sender is always the selected Gmail mailbox. Custom `from` and `from_email` properties are not supported and are rejected.

## 8. Success response

A successful request returns HTTP 200:

```json
{
  "data": {
    "id": "SENDVANTA_MESSAGE_ID",
    "provider_message_id": "GMAIL_MESSAGE_ID",
    "account_id": "CONNECTED_ACCOUNT_ID",
    "sent_24h": 1,
    "limit": 500
  }
}
```

Save the returned IDs for your own application logs. A successful response means Gmail accepted the message for sending.

## 9. HTTP errors

| Status | Meaning |
|---|---|
| 400 | Invalid JSON, invalid recipient, missing subject/body, unsupported custom sender, or missing template variables |
| 401 | Missing, malformed, invalid, or revoked Bearer API key |
| 404 | Template does not exist or is not owned by this API key's user |
| 409 | No connected/eligible Gmail mailbox for this user |
| 429 | Mailbox reached the 500 successful-send rolling 24-hour application safety cap |
| 502 | Gmail/provider send failed; inspect the JSON `error` and optional `code` |

Error responses contain JSON with an `error` message. Some send failures also include a machine-readable `code`.

## 10. Limits and responsible use

- Sendvanta's application safety cap is 500 successful sends per connected Gmail mailbox per rolling 24 hours. Google's own quotas may be lower.
- Follow Google API quotas and policies. Do not rotate accounts to bypass provider limits.
- Send only to recipients who expect your message. Respect consent, unsubscribe requests, and applicable anti-spam/privacy laws.
- API keys are user-scoped and revocable. Revoke compromised keys and create replacements.
- The public API-key endpoint does not expose other users, Gmail mailboxes, or private templates.

## 11. API endpoint summary

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| POST | `/v1/emails` | Bearer API key | Send plain text or template-based email |
| GET | `/api/keys` | Dashboard session | List your own API keys |
| POST | `/api/keys` | Dashboard session | Create a key; raw secret shown once |
| DELETE | `/api/keys/{id}` | Dashboard session | Revoke your own API key |

The API key management endpoints are dashboard/session endpoints, not public Bearer-token endpoints.
