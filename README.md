# Pulse – AI fitness coach

A single-page fitness coach (`public/index.html`) with one small server endpoint, `POST /api/coach`, that calls Claude with your Anthropic API key. The key stays on the server; the browser never sees it.

```
public/index.html     the app (all UI, stored in each visitor's browser)
lib/coach.js          the endpoint logic, shared by both hosts
api/coach.js          Vercel Function wrapper
cloudflare/worker.js  Cloudflare Worker wrapper (serves public/ too)
wrangler.toml         Cloudflare config (Vercel ignores it)
vercel.json           Vercel config (60 s limit for the coach function)
test/coach.test.js    endpoint tests against a fake API: npm test
```

## Get an API key

Create one at https://platform.claude.com (Settings → API keys). Every coach message is billed to that account. The default model is Claude Opus 5.5 (`claude-opus-5-5`); set `COACH_MODEL` to use another.

## Deploy on Vercel

1. Push this folder to a GitHub repository, then in Vercel choose **Add New → Project** and import it. Leave the framework preset as **Other**, with no build command; Vercel serves `public/` and turns `api/coach.js` into a function.
2. In the project's **Settings → Environment Variables**, add `ANTHROPIC_API_KEY`. Optionally add `ACCESS_CODE` (see below) and `COACH_MODEL`.
3. Deploy. Visit the site and send the coach a message.

Or from a terminal: `npx vercel` then `npx vercel env add ANTHROPIC_API_KEY` and `npx vercel --prod`.

Local development: copy `.env.example` to `.env.local`, fill in the key, then run `npx vercel dev`.

## Deploy on Cloudflare (alternative)

```bash
npm install
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler deploy
```

The Worker serves the page from `public/` and handles `/api/coach`. Local development: put `ANTHROPIC_API_KEY=...` in `.dev.vars`, then `npx wrangler dev`.

## Keeping costs under control

The endpoint is public: anyone who finds the site can use your key's credit. It already caps message size, history length and photo size, but you should also:

- **Set `ACCESS_CODE`** if the coach is only for you or a small group. Visitors are asked for the code once, and it's remembered in their browser.
- **Set a monthly spend limit** on the API key's workspace at platform.claude.com.
- **Add rate limiting** with Vercel Firewall rules or Cloudflare WAF rate-limiting rules on `/api/coach`.

## Notes

- Profiles, meals, plans and chat history are stored in each visitor's browser (`localStorage`), as before. Nothing is shared between devices.
- Refused requests are retried on a fallback model automatically (`fallbacks: "default"`); if all models decline, the coach says it can't help with that one.
