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

## Deploy on Vercel

1. Push this folder to a GitHub repository, then in Vercel choose **Add New → Project** and import it. Leave the framework preset as **Other**, with no build command; Vercel serves `public/` and turns `api/coach.js` into a function.
2. In the project's **Settings → Environment Variables**, add `GEMINI_API_KEY`. Optionally add `ACCESS_CODE` (see below) and `GEMINI_MODEL`.
3. Deploy. Visit the site and send the coach a message.

Or from a terminal: `npx vercel` then `npx vercel env add GEMINI_API_KEY` and `npx vercel --prod`.

Local development: copy `.env.example` to `.env.local`, fill in the key, then run `npx vercel dev`.

## Deploy on Cloudflare (alternative)

```bash
npm install
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler deploy
```

The Worker serves the page from `public/` and handles `/api/coach`. Local development: put `GEMINI_API_KEY=...` in `.dev.vars`, then `npx wrangler dev`.

## Keeping costs under control

The endpoint is public: anyone who finds the site can use your key's quota (or credit, if billing is on). It already caps message size, history length and photo size, but you should also:

- **Set `ACCESS_CODE`** if the coach is only for you or a small group. Visitors are asked for the code once, and it's remembered in their browser.
- **Keep billing off** for the key's Google Cloud project if you want to stay on the free tier, or set a budget alert if you turn it on.
- **Add rate limiting** with Vercel Firewall rules or Cloudflare WAF rate-limiting rules on `/api/coach`.

## Notes

- Profiles, meals, plans and chat history are stored in each visitor's browser (`localStorage`), as before. Nothing is shared between devices.
- If Gemini blocks a request (safety filters), the coach says it can't help with that one. When the free quota runs out, it says it's busy and to try again later.
