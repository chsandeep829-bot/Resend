/**
 * Sendvanta project Authentication client.
 *
 * The project key is a browser-visible project identifier, not a private secret.
 * Keep privileged operations and any future server-only credentials on your backend.
 */
export class SendvantaAuth {
  constructor({ baseUrl = "https://sendvanta.s-d.us.ci", apiKey } = {}) {
    const base = new URL(String(baseUrl));
    if (base.protocol !== "https:" && base.hostname !== "localhost") {
      throw new Error("Sendvanta Authentication requires HTTPS (localhost is allowed for development).");
    }
    if (!/^sv_auth_[A-Za-z0-9_-]{40,}$/.test(String(apiKey || ""))) {
      throw new Error("A valid Sendvanta project API key is required.");
    }
    this.baseUrl = base.toString().replace(/\/$/, "");
    this.apiKey = apiKey;
  }

  async request(action, payload = {}) {
    const response = await fetch(this.baseUrl + "/v1/auth/" + action, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + this.apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || "Sendvanta Authentication request failed.");
      error.status = response.status;
      error.code = data.code || "AUTH_REQUEST_FAILED";
      throw error;
    }
    return data;
  }

  getOAuthUrl(provider, { projectId, redirectUri } = {}) {
    if (!["google", "github"].includes(provider)) {
      throw new Error("Provider must be google or github.");
    }
    if (!projectId || !redirectUri) {
      throw new Error("projectId and redirectUri are required.");
    }
    const redirect = new URL(redirectUri);
    if (redirect.protocol !== "https:" && redirect.hostname !== "localhost") {
      throw new Error("OAuth redirect URI must use HTTPS (localhost is allowed for development where supported).");
    }
    const url = new URL(this.baseUrl + "/v1/auth/oauth/" + provider);
    url.searchParams.set("project_id", projectId);
    url.searchParams.set("redirect_uri", redirect.toString());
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

  signUp({ email, password, name = "" }) {
    return this.request("signup", { email, password, name });
  }

  signIn({ email, password }) {
    return this.request("login", { email, password });
  }

  getSession(token) {
    if (!token) throw new Error("A session token is required.");
    return this.request("session", { token });
  }

  signOut(token) {
    if (!token) throw new Error("A session token is required.");
    return this.request("logout", { token });
  }

  exchangeOAuthCode(code) {
    if (!code) throw new Error("OAuth exchange code is required.");
    return this.request("oauth/exchange", { code });
  }

  async completeOAuthRedirect() {
    if (typeof window === "undefined") {
      throw new Error("OAuth callback handling must run in a browser.");
    }
    const url = new URL(window.location.href);
    const code = url.searchParams.get("code");
    if (!code) return null;
    url.searchParams.delete("code");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    return this.exchangeOAuthCode(code);
  }
}
