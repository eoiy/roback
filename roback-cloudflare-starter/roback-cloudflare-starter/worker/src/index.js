const ROBLOX_AUTHORIZE = "https://apis.roblox.com/oauth/v1/authorize";
const ROBLOX_TOKEN = "https://apis.roblox.com/oauth/v1/token";
const ROBLOX_USERINFO = "https://apis.roblox.com/oauth/v1/userinfo";

function corsHeaders(origin, env) {
  const allowed = env.SITE_URL;
  const ok = origin && allowed && origin === allowed;
  return {
    "Access-Control-Allow-Origin": ok ? origin : allowed || "null",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}
function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function randomToken(length = 48) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return b64url(bytes);
}
async function challenge(verifier) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(digest));
}
function safeRedirect(env, params) {
  const url = new URL("/", env.SITE_URL);
  for (const [key, value] of Object.entries(params)) if (value) url.searchParams.set(key, value);
  return Response.redirect(url.toString(), 302);
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const cors = corsHeaders(origin, env);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(request.url);

    if (url.pathname === "/health") return json({ ok: true, service: "roback-api" }, 200, cors);

    if (url.pathname === "/auth/start" && request.method === "POST") {
      if (!env.ROBLOX_CLIENT_ID || !env.ROBLOX_REDIRECT_URI || !env.SITE_URL || !env.DB) {
        return json({ error: "Worker configuration is incomplete." }, 500, cors);
      }
      const state = randomToken(32);
      const verifier = randomToken(48);
      const codeChallenge = await challenge(verifier);
      await env.DB.prepare("INSERT INTO oauth_states (state, verifier, created_at) VALUES (?, ?, ?)")
        .bind(state, verifier, Math.floor(Date.now() / 1000)).run();

      const auth = new URL(ROBLOX_AUTHORIZE);
      auth.searchParams.set("client_id", env.ROBLOX_CLIENT_ID);
      auth.searchParams.set("redirect_uri", env.ROBLOX_REDIRECT_URI);
      auth.searchParams.set("scope", "openid profile");
      auth.searchParams.set("response_type", "code");
      auth.searchParams.set("state", state);
      auth.searchParams.set("code_challenge", codeChallenge);
      auth.searchParams.set("code_challenge_method", "S256");
      return json({ authorization_url: auth.toString() }, 200, cors);
    }

    if (url.pathname === "/oauth/callback" && request.method === "GET") {
      const code = url.searchParams.get("code");
      const state = url.searchParams.get("state");
      const oauthError = url.searchParams.get("error");
      if (!state) return safeRedirect(env, { error: "invalid_state" });

      const row = await env.DB.prepare("SELECT verifier, created_at FROM oauth_states WHERE state = ?")
        .bind(state).first();
      if (!row) return safeRedirect(env, { error: "invalid_or_expired_state" });
      await env.DB.prepare("DELETE FROM oauth_states WHERE state = ?").bind(state).run();

      const now = Math.floor(Date.now() / 1000);
      if (now - row.created_at > 600) return safeRedirect(env, { error: "expired_state" });
      if (oauthError) return safeRedirect(env, { error: "authorization_denied" });
      if (!code) return safeRedirect(env, { error: "missing_code" });

      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: row.verifier,
        client_id: env.ROBLOX_CLIENT_ID,
        client_secret: env.ROBLOX_CLIENT_SECRET,
        redirect_uri: env.ROBLOX_REDIRECT_URI
      });
      const tokenResponse = await fetch(ROBLOX_TOKEN, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body
      });
      if (!tokenResponse.ok) return safeRedirect(env, { error: "token_exchange_failed" });
      const tokens = await tokenResponse.json();

      const userResponse = await fetch(ROBLOX_USERINFO, {
        headers: { Authorization: `Bearer ${tokens.access_token}` }
      });
      if (!userResponse.ok) return safeRedirect(env, { error: "userinfo_failed" });
      const user = await userResponse.json();
      if (!user.sub) return safeRedirect(env, { error: "missing_user_id" });

      await env.DB.prepare(
        `INSERT INTO linked_roblox_accounts (roblox_user_id, username, display_name, profile_url, linked_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(roblox_user_id) DO UPDATE SET
           username = excluded.username,
           display_name = excluded.display_name,
           profile_url = excluded.profile_url,
           linked_at = excluded.linked_at`
      ).bind(String(user.sub), user.preferred_username || "", user.name || "", user.profile || "", now).run();

      return safeRedirect(env, {
        linked: "1",
        user_id: String(user.sub),
        username: user.preferred_username || user.name || "Roblox user"
      });
    }

    return json({ error: "Not found" }, 404, cors);
  }
};
