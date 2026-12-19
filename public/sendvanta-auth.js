/**
 * Sendvanta project Authentication client.
 * The project API key is domain-restricted; use it only from an authorized origin.
 */
export class SendvantaAuth {
  constructor({ baseUrl, apiKey }) {
    this.baseUrl = String(baseUrl).replace(/\/$/, "");
    this.baseUrl = String(baseUrl).replace(/\\/$/, "");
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
  signUp({ email, password, name = "" }) { return this.request("signup", { email, password, name }); }
  signIn({ email, password }) { return this.request("login", { email, password }); }
  getSession(token) { return this.request("session", { token }); }
  signOut(token) { return this.request("logout", { token }); }
}
