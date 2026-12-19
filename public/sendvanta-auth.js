/**
 * Sendvanta project Authentication client.
 * The project API key is domain-restricted; use it only from an authorized origin.
 */
export class SendvantaAuth {
  constructor({ baseUrl, apiKey }) {
    this.baseUrl = String(baseUrl).replace(/\/$/, "");
    this.apiKey = apiKey;
  }
  async request(action, payload = {}) {
    const response = await fetch(this.baseUrl + "/v1/auth/" + action, {
      method: "POST",
      headers: { "Authorization": "Bearer " + this.apiKey, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "Sendvanta Authentication request failed.");
      error.status = response.status;
      error.code = data.code;
      throw error;
    }
    return data;
  }
  getOAuthUrl(provider, { projectId, redirectUri } = {}) {
    if (!["google", "github"].includes(provider)) throw new Error("Provider must be google or github.");
    if (!projectId || !redirectUri) throw new Error("projectId and redirectUri are required.");
    const url = new URL(this.baseUrl + "/v1/auth/oauth/" + provider);
    url.searchParams.set("project_id", projectId);
    url.searchParams.set("redirect_uri", redirectUri);
    return url.toString();
  }
  signInWithGoogle(options) {
    if (typeof window === "undefined") throw new Error("Google sign-in must run in a browser.");
    window.location.assign(this.getOAuthUrl("google", options));
  }
  signInWithGitHub(options) {
    if (typeof window === "undefined") throw new Error("GitHub sign-in must run in a browser.");
    window.location.assign(this.getOAuthUrl("github", options));
  }
  exchangeOAuthCode(code) { return this.request("oauth/exchange", { code }); }
  async completeOAuthRedirect() {
    if (typeof window === "undefined") throw new Error("OAuth callback handling must run in a browser.");
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    if (!code) return null;
    url.searchParams.delete("code");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    return this.exchangeOAuthCode(code);
  }
  signUp({ email, password, name = "" }) { return this.request("signup", { email, password, name }); }
  signIn({ email, password }) { return this.request("login", { email, password }); }
  getSession(token) { return this.request("session", { token }); }
  signOut(token) { return this.request("logout", { token }); }
}
