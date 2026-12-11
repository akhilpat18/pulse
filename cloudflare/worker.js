// Cloudflare Worker: serves the page from ./public and handles POST /api/coach.
// Set the key once: Cloudflare dashboard → this Worker → Settings → Variables
// and Secrets → add GEMINI_API_KEY (type Secret).
import { DurableObject } from "cloudflare:workers";
import { handleCoach } from "../lib/coach.js";

// Strict limits on the Gemini key, shared by every visitor (change them with
// the KEY_PER_MINUTE and KEY_PER_DAY variables in the dashboard or wrangler.toml).
const DEFAULT_PER_MINUTE = 15;
const DEFAULT_PER_DAY = 1000;

// One counter for the API key. A Durable Object handles one request at a time,
// so the count is exact everywhere in the world (unlike the per-visitor limit).
export class KeyLimiter extends DurableObject {
  async take(perMinute, perDay) {
    const now = Date.now();
    const minute = Math.floor(now / 60_000);
    const day = Math.floor(now / 86_400_000); // UTC day
    const s = (await this.ctx.storage.get("count")) || {};
    if (s.minute !== minute) { s.minute = minute; s.perMinute = 0; }
    if (s.day !== day) { s.day = day; s.perDay = 0; }
    if (s.perDay >= perDay) return { ok: false, scope: "day", retryAfter: Math.ceil(((day + 1) * 86_400_000 - now) / 1000) };
    if (s.perMinute >= perMinute) return { ok: false, scope: "minute", retryAfter: Math.ceil(((minute + 1) * 60_000 - now) / 1000) };
    s.perMinute++;
    s.perDay++;
    await this.ctx.storage.put("count", s);
    return { ok: true };
  }
}

const limited = (error, retryAfter) =>
  new Response(JSON.stringify({ error }), {
    status: 429,
    headers: { "content-type": "application/json", "cache-control": "no-store", "retry-after": String(retryAfter) },
  });

// Returns a 429 response if this request is over a limit, otherwise null.
async function checkLimits(request, env) {
  // 1. Each visitor (by IP address): approximate, per Cloudflare location.
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  if (env.VISITOR_LIMIT && !(await env.VISITOR_LIMIT.limit({ key: "visitor:" + ip })).success) {
    return limited("too_many_requests", 60);
  }
  // 2. The API key: strict, for the whole site.
  if (env.KEY_LIMITER) {
    const perMinute = Number(env.KEY_PER_MINUTE) || DEFAULT_PER_MINUTE;
    const perDay = Number(env.KEY_PER_DAY) || DEFAULT_PER_DAY;
    const counter = env.KEY_LIMITER.get(env.KEY_LIMITER.idFromName("GEMINI_API_KEY"));
    const r = await counter.take(perMinute, perDay);
    if (!r.ok) return limited(r.scope === "day" ? "daily_limit" : "key_limit", r.retryAfter);
  }
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/coach") {
      if (request.method === "POST") {
        const over = await checkLimits(request, env);
        if (over) return over;
      }
      return handleCoach(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
