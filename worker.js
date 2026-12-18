const COOKIE = "__Host-resend_session";
const STATE_COOKIE = "__Host-resend_oauth";
const SESSION_TTL = 60 * 60 * 24 * 14;
const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO = "https://openidconnect.googleapis.com/v1/userinfo";

function b64url(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
function fromB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(s + "=".repeat((4 - s.length % 4) % 4));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}
function hexBytes(hex) {
  if (!/^[0-9a-f]{64}$/i.test(hex || "")) throw new Error("TOKEN_ENCRYPTION_KEY must be 64 hex characters");
  return Uint8Array.from(hex.match(/.{2}/g), x => parseInt(x, 16));
}
function cookieValue(request, name) {
  const line = request.headers.get("Cookie") || "";
  for (const part of line.split(";")) {
    const i = part.indexOf("=");
    if (i > -1 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
function setCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function clearCookie(name) {
  return `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}
async function sha256(value) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
async function hmac(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value))));
}
async function encrypt(value, env) {
  const key = await crypto.subtle.importKey("raw", hexBytes(env.TOKEN_ENCRYPTION_KEY), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
  return b64url(iv) + "." + b64url(new Uint8Array(cipher));
}
async function decrypt(value, env) {
  const [iv, data] = value.split(".");
  const key = await crypto.subtle.importKey("raw", hexBytes(env.TOKEN_ENCRYPTION_KEY), "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64url(iv) }, key, fromB64url(data));
  return new TextDecoder().decode(plain);
}
function configReady(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.SESSION_SECRET && env.TOKEN_ENCRYPTION_KEY && env.DB);
}
async function sessionUser(request, env) {
  const raw = cookieValue(request, COOKIE);
  if (!raw || !env.DB) return null;
  const hash = await sha256(raw);
  const row = await env.DB.prepare("SELECT s.user_id,s.expires_at,u.email,u.name,u.picture FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id_hash=?").bind(hash).first();
  if (!row || row.expires_at < Math.floor(Date.now() / 1000)) {
    if (row) await env.DB.prepare("DELETE FROM sessions WHERE id_hash=?").bind(hash).run();
    return null;
  }
  return { id: row.user_id, email: row.email, name: row.name, picture: row.picture };
}
async function saveSession(userId, env) {
  const raw = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare("INSERT INTO sessions(id_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)").bind(await sha256(raw), userId, now + SESSION_TTL, now).run();
  return raw;
}
async function exchangeCode(code, env, redirectUri) {
  const res = await fetch(GOOGLE_TOKEN, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: "authorization_code" })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.error || "Google token exchange failed");
  return data;
}
async function accessTokenFor(userId, env) {
  const row = await env.DB.prepare("SELECT encrypted_access_token,encrypted_refresh_token,access_expires_at,scope FROM oauth_tokens WHERE user_id=?").bind(userId).first();
  if (!row) throw new Error("Connect a Gmail account first.");
  if (row.access_expires_at > Math.floor(Date.now() / 1000) + 60) return decrypt(row.encrypted_access_token, env);
  if (!row.encrypted_refresh_token) throw new Error("Gmail authorization expired. Reconnect your Google account.");
  const refresh = await decrypt(row.encrypted_refresh_token, env);
  const res = await fetch(GOOGLE_TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refresh, grant_type: "refresh_token" }) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || "Could not refresh Gmail authorization. Reconnect your account.");
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare("UPDATE oauth_tokens SET encrypted_access_token=?,access_expires_at=?,updated_at=? WHERE user_id=?").bind(await encrypt(data.access_token, env), now + (data.expires_in || 3600), now, userId).run();
  return data.access_token;
}
async function handle(request, env) {
  const url = new URL(request.url);
  const redirectUri = url.origin + "/auth/google/callback";

  if (url.pathname === "/api/health") return json({ status: "ok", service: "resend", provider: "gmail-api", configured: configReady(env), database: Boolean(env.DB) });

  if (url.pathname === "/auth/google") {
    if (!configReady(env)) return json({ error: "Google OAuth is not configured. Add the four Worker secrets and D1 binding." }, 503);
    const state = b64url(crypto.getRandomValues(new Uint8Array(24)));
    const signature = await hmac(state, env.SESSION_SECRET);
    const auth = new URL(GOOGLE_AUTH);
    auth.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: "code", scope: "openid email profile https://www.googleapis.com/auth/gmail.send", access_type: "offline", prompt: "consent select_account", include_granted_scopes: "true", state }).toString();
    return new Response(null, { status: 302, headers: { Location: auth.toString(), "Set-Cookie": setCookie(STATE_COOKIE, state + "." + signature, 600), "Cache-Control": "no-store" } });
  }

  if (url.pathname === "/auth/google/callback") {
    if (!configReady(env)) return json({ error: "Google OAuth configuration is incomplete." }, 503);
    const stateCookie = cookieValue(request, STATE_COOKIE);
    const state = url.searchParams.get("state");
    if (!stateCookie || !state || url.searchParams.has("error")) return new Response("Google sign-in was cancelled or invalid.", { status: 400, headers: { "Set-Cookie": clearCookie(STATE_COOKIE) } });
    const [stored, sig] = stateCookie.split(".");
    if (stored !== state || !sig || sig !== await hmac(state, env.SESSION_SECRET)) return new Response("Invalid OAuth state. Please try again.", { status: 400, headers: { "Set-Cookie": clearCookie(STATE_COOKIE) } });
    try {
      const token = await exchangeCode(url.searchParams.get("code"), env, redirectUri);
      const infoRes = await fetch(GOOGLE_USERINFO, { headers: { Authorization: "Bearer " + token.access_token } });
      const info = await infoRes.json();
      if (!infoRes.ok || !info.sub || !info.email || info.email_verified !== true) throw new Error("Google did not return a verified email identity.");
      const now = Math.floor(Date.now() / 1000);
      const existing = await env.DB.prepare("SELECT id FROM users WHERE google_sub=?").bind(info.sub).first();
      const userId = existing?.id || crypto.randomUUID();
      await env.DB.prepare("INSERT INTO users(id,google_sub,email,name,picture,created_at,updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,name=excluded.name,picture=excluded.picture,updated_at=excluded.updated_at").bind(userId, info.sub, info.email, info.name || "", info.picture || "", now, now).run();
      const old = await env.DB.prepare("SELECT encrypted_refresh_token FROM oauth_tokens WHERE user_id=?").bind(userId).first();
      const refreshToken = token.refresh_token ? await encrypt(token.refresh_token, env) : old?.encrypted_refresh_token;
      if (!refreshToken) throw new Error("Google did not provide offline access. Remove this app from Google Account permissions and reconnect.");
      await env.DB.prepare("INSERT INTO oauth_tokens(user_id,encrypted_access_token,encrypted_refresh_token,access_expires_at,scope,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET encrypted_access_token=excluded.encrypted_access_token,encrypted_refresh_token=excluded.encrypted_refresh_token,access_expires_at=excluded.access_expires_at,scope=excluded.scope,updated_at=excluded.updated_at").bind(userId, await encrypt(token.access_token, env), refreshToken, now + (token.expires_in || 3600), token.scope || "", now).run();
      const session = await saveSession(userId, env);
      const headers = new Headers({ Location: "/?connected=1", "Cache-Control": "no-store" });\n      headers.append("Set-Cookie", setCookie(COOKIE, session, SESSION_TTL));\n      headers.append("Set-Cookie", clearCookie(STATE_COOKIE));\n      return new Response(null, { status: 302, headers });
    } catch (e) {
      return new Response("Google connection failed: " + e.message, { status: 400, headers: { "Set-Cookie": clearCookie(STATE_COOKIE), "Cache-Control": "no-store" } });
    }
  }

  if (url.pathname === "/api/me" && request.method === "GET") {
    const user = await sessionUser(request, env);
    if (!user) return json({ user: null });
    return json({ user, connected: Boolean(await env.DB.prepare("SELECT user_id FROM oauth_tokens WHERE user_id=?").bind(user.id).first()) });
  }

  if (url.pathname === "/api/logout" && request.method === "POST") {
    const raw = cookieValue(request, COOKIE);
    if (raw) await env.DB.prepare("DELETE FROM sessions WHERE id_hash=?").bind(await sha256(raw)).run();
    return json({ ok: true }, 200, { "Set-Cookie": clearCookie(COOKIE) });
  }

  if (url.pathname === "/api/logs" && request.method === "GET") {
    const user = await sessionUser(request, env);
    if (!user) return json({ error: "Sign in required." }, 401);
    const rows = await env.DB.prepare("SELECT id,recipient,subject,status,error,created_at FROM email_logs WHERE user_id=? ORDER BY created_at DESC LIMIT 100").bind(user.id).all();
    return json({ logs: rows.results || [] });
  }

  if (url.pathname === "/api/test-email" && request.method === "POST") {
    const user = await sessionUser(request, env);
    if (!user) return json({ error: "Connect Gmail before sending." }, 401);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON body." }, 400); }
    const to = String(body.to || "").trim();
    const subject = String(body.subject || "").trim();
    const message = String(body.body || "").trim();
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to) || /[\r\n]/.test(to) || !subject || /[\r\n]/.test(subject) || !message || subject.length > 200 || message.length > 20000) return json({ error: "Enter a valid recipient, subject (max 200 chars) and message (max 20,000 chars)." }, 400);
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM email_logs WHERE user_id=? AND created_at>? AND status='sent'").bind(user.id, Math.floor(Date.now()/1000)-86400).first();
    if ((recent?.n || 0) >= 500) return json({ error: "Daily Gmail sending limit reached for this workspace." }, 429);
    const id = crypto.randomUUID();
    const now = Math.floor(Date.now()/1000);
    try {
      const access = await accessTokenFor(user.id, env);
      const mime = "To: " + to + "\r\nSubject: " + subject + "\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n" + message;
      const raw = b64url(new TextEncoder().encode(mime));
      const sent = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: "Bearer " + access, "Content-Type": "application/json" }, body: JSON.stringify({ raw }) });
      const result = await sent.json();
      if (!sent.ok) throw new Error(result.error?.message || "Gmail send failed.");
      await env.DB.prepare("INSERT INTO email_logs(id,user_id,recipient,subject,status,provider_message_id,error,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id,user.id,to,subject,"sent",result.id || null,null,now).run();
      return json({ ok: true, id, provider_message_id: result.id || null });
    } catch (e) {
      await env.DB.prepare("INSERT INTO email_logs(id,user_id,recipient,subject,status,provider_message_id,error,created_at) VALUES(?,?,?,?,?,?,?,?)").bind(id,user.id,to,subject,"failed",null,e.message.slice(0,500),now).run();
      return json({ error: e.message }, 502);
    }
  }

  if (url.pathname.startsWith("/api/")) return json({ error: "API endpoint not found." }, 404);
  return env.ASSETS.fetch(request);
}
export default { async fetch(request, env) {
  try { return await handle(request, env); }
  catch (error) {
    console.error("request_failed", { message: error?.message || "unknown" });
    return json({ error: "Internal server error." }, 500);
  }
} };
