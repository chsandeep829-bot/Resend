export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": url.origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Vary": "Origin"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (url.pathname === "/api/health") {
      return Response.json({ status: "ok", service: "resend", version: "0.1.0", provider: "gmail-api", configured: false }, { headers: cors });
    }
    if (url.pathname === "/api/test-email" && request.method === "POST") {
      return Response.json({ error: "Gmail OAuth is not configured yet. Complete the secure Google OAuth setup before sending." }, { status: 503, headers: cors });
    }
    if (url.pathname.startsWith("/api/")) {
      return Response.json({ error: "API endpoint not implemented yet." }, { status: 404, headers: cors });
    }
    return env.ASSETS.fetch(request);
  }
};