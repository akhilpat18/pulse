# Pulse – AI fitness coach

A single-page fitness coach (`public/index.html`) with one small server endpoint, `POST /api/coach`, that calls Google's Gemini API with your Gemini API key. The key stays on the server; the browser never sees it.

```
public/index.html     the app (all UI, stored in each visitor's browser)
lib/coach.js          the endpoint logic, shared by both hosts
api/coach.js          Vercel Function wrapper
cloudflare/worker.js  Cloudflare Worker wrapper (serves public/ too)
wrangler.toml         Cloudflare config (Vercel ignores it)
vercel.json           Vercel config (60 s limit for the coach function)
test/coach.test.js    endpoint tests against a fake Gemini API: npm test
```

## Get an API key

Create one in Google AI Studio at https://aistudio.google.com/apikey (the "Default Gemini Project" is fine). Without billing turned on, the project stays on Google's free tier, which has usage limits; check Google's current terms for how free-tier data is used. The default model is `gemini-3.8-flash`; set `GEMINI_MODEL` to use another.

## Deploy on Cloudflare

The site runs as a Cloudflare Worker (`wrangler.toml`): it serves `public/` and handles `/api/coach`.

1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Import a repository**, pick this GitHub repository and deploy with the defaults (deploy command `npx wrangler deploy`). Every push to `main` then redeploys.
2. In the Worker's **Settings → Variables and Secrets**, add `GEMINI_API_KEY` as a **Secret**. Optionally add `ACCESS_CODE` (see below) and `GEMINI_MODEL`.
3. Open the `*.workers.dev` address shown on the Worker's page.

Or from a terminal:

```bash
npm install
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

Local development: put `GEMINI_API_KEY=...` in `.dev.vars`, then `npx wrangler dev`.

### Rate limits

`wrangler.toml` sets two Cloudflare rate limits on `/api/coach`: each visitor (by IP address) gets at most 8 coach requests a minute, and the whole site at most 30. Over the limit, the coach says "You're sending messages too quickly". Change `limit` in `wrangler.toml` to adjust them (`period` can be 10 or 60 seconds). Cloudflare counts these per location, so they're approximate.

## Vercel (previous host)

`api/coach.js` and `vercel.json` still let the same code run on Vercel with `GEMINI_API_KEY` set there; the rate limits above apply only on Cloudflare.

## Keeping costs under control

The endpoint is public: anyone who finds the site can use your key's quota (or credit, if billing is on). It already caps message size, history length and photo size, but you should also:

- **Set `ACCESS_CODE`** if the coach is only for you or a small group. Visitors are asked for the code once, and it's remembered in their browser.
- **Keep billing off** for the key's Google Cloud project if you want to stay on the free tier, or set a budget alert if you turn it on.
- **Rate limits** are on by default on Cloudflare (see above).

## Notes

- Profiles, meals, plans and chat history are stored in each visitor's browser (`localStorage`), as before. Nothing is shared between devices.
- If Gemini blocks a request (safety filters), the coach says it can't help with that one. When the free quota runs out, it says it's busy and to try again later.
