// Cloudflare Worker: serves the page from ./public and handles POST /api/coach.
// Deploy with `npx wrangler deploy` (see wrangler.toml), after setting the key:
//   npx wrangler secret put ANTHROPIC_API_KEY
import { handleCoach } from "../lib/coach.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/coach") return handleCoach(request, env);
    return env.ASSETS.fetch(request);
  },
};
