# Resend starter — Gmail API edition

A starter dashboard with Google OAuth and a **Send test email** button. It uses the Gmail API `users.messages.send` endpoint; no SMTP credentials are needed.

## Google OAuth setup

1. Enable the Gmail API in the same Google Cloud project.
2. Configure the OAuth consent screen as External and add the Google account you will connect as a test user while publishing status is Testing.
3. Create an OAuth Client ID of type **Web application**.
4. Add this exact Authorized redirect URI for local development: `http://localhost:3000/auth/google/callback`.
5. Set the following server environment variables (never commit them):

```env
PORT=3000
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3000/auth/google/callback
SESSION_SECRET=replace-with-a-long-random-secret
```

6. Run `npm install`, then `npm run dev`, open `http://localhost:3000`, and choose **Connect Gmail**.
7. Authorize the Google account, then enter a recipient and click **Send test email**.

The app requests only the `gmail.send` scope. OAuth tokens are held in the server-side session. The default Express memory session store is for local testing only; production needs a persistent session store, HTTPS, secure secret management, account-level access controls, quotas, audit logs, abuse prevention, and a verified domain. For production hosting, add that host's exact HTTPS callback URL to Google Cloud and set `GOOGLE_REDIRECT_URI` to match it.

Never share or commit the OAuth client secret, access tokens, refresh tokens, or session secret. Do not send passwords to users; use short-lived, single-use reset links or OTPs.
