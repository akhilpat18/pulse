// Cloudflare Worker: serves the page from ./public and handles POST /api/coach.
// Set the key once: Cloudflare dashboard → this Worker → Settings → Variables
// and Secrets → add GEMINI_API_KEY (type Secret).
import { handleCoach } from "../lib/coach.js";

// Rate limits from wrangler.toml: per visitor, then for the whole site.
async function overLimit(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const checks = [
    [env.VISITOR_LIMIT, "visitor:" + ip],
    [env.SITE_LIMIT, "site"],
  ];
  for (const [limiter, key] of checks) {
    if (limiter && !(await limiter.limit({ key })).success) return true;
  }
  return false;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/coach") {
      if (request.method === "POST" && (await overLimit(request, env))) {
        return new Response(JSON.stringify({ error: "too_many_requests" }), {
          status: 429,
          headers: { "content-type": "application/json", "cache-control": "no-store", "retry-after": "60" },
        });
      }
      return handleCoach(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
