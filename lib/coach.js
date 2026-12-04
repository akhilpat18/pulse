// Shared server logic for POST /api/coach, used by both the Vercel function
// (api/coach.js) and the Cloudflare Worker (cloudflare/worker.js).
//
// The browser never sees the Anthropic API key. It sends the conversation
// (and optionally one camera photo) here, and gets the reply back as
// newline-delimited JSON:
//   {"t":"text chunk"}            many times, as the reply is written
//   {"done":true,"stop":"..."}    once at the end (stop = the API's stop_reason)
//   {"error":"code"}              if something fails after streaming began
// Errors before streaming starts come back as a normal HTTP error with
// {"error":"code"}.

import Anthropic from "@anthropic-ai/sdk";

const DEFAULT_MODEL = "claude-opus-5-5";
// Models that accept server-side refusal fallbacks with fallbacks: "default".
const FALLBACK_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
  "claude-sonnet-5-5",
]);

// Limits that keep a public endpoint from being used for anything but the app.
const MAX_MESSAGES = 24;
const MAX_TEXT_CHARS = 40_000;
const MAX_IMAGES = 2;
const MAX_IMAGE_BASE64 = 3_000_000; // about 2.2 MB per image
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const SYSTEM =
  "You are Pulse, a fitness coach inside a web app. Each request carries the app's " +
  "instructions and the user's data in the user turn: follow them. You are not a doctor; " +
  "suggest a professional for pain or injury.";
const JSON_SYSTEM =
  " This reply is read by code: answer with only the JSON value the request describes, " +
  "with no other text and no code fences.";

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

function readMessages(body) {
  if (!Array.isArray(body.messages)) return null;
  let total = 0;
  const messages = [];
  for (const m of body.messages.slice(-MAX_MESSAGES)) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) return null;
    if (typeof m.content !== "string" || !m.content.trim()) continue;
    total += m.content.length;
    messages.push({ role: m.role, content: m.content });
  }
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return null;
  if (total > MAX_TEXT_CHARS) return null;

  const images = Array.isArray(body.images) ? body.images : [];
  if (images.length > MAX_IMAGES) return null;
  const blocks = [];
  for (const img of images) {
    if (!img || !IMAGE_TYPES.has(img.media_type)) return null;
    if (typeof img.data !== "string" || !img.data || img.data.length > MAX_IMAGE_BASE64) return null;
    blocks.push({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } });
  }
  if (blocks.length) {
    const last = messages[messages.length - 1];
    last.content = [...blocks, { type: "text", text: last.content }];
  }
  return messages;
}

function errorCode(err) {
  if (err instanceof Anthropic.RateLimitError) return [429, "rate_limited"];
  if (err instanceof Anthropic.AuthenticationError) return [500, "not_configured"];
  if (err instanceof Anthropic.PermissionDeniedError) return [500, "not_configured"];
  if (err instanceof Anthropic.BadRequestError) return [400, "bad_request"];
  if (err instanceof Anthropic.APIError) return [502, "upstream_error"];
  return [502, "upstream_error"];
}

/**
 * @param {Request} request
 * @param {Record<string, string | undefined>} env  ANTHROPIC_API_KEY, optional COACH_MODEL and ACCESS_CODE
 * @param {{ fetch?: typeof fetch }} [opts]          a fetch override, for tests
 * @returns {Promise<Response>}
 */
export async function handleCoach(request, env, opts = {}) {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!env.ANTHROPIC_API_KEY) return json(500, { error: "not_configured" });
  if (env.ACCESS_CODE && request.headers.get("x-access-code") !== env.ACCESS_CODE) {
    return json(401, { error: "bad_access_code" });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "bad_request" });
  }
  const messages = body && typeof body === "object" ? readMessages(body) : null;
  if (!messages) return json(400, { error: "bad_request" });

  const model = env.COACH_MODEL || DEFAULT_MODEL;
  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
  });
  const params = {
    model,
    max_tokens: 8000,
    output_config: { effort: "low" }, // short coaching replies; raise if answers feel thin
    system: SYSTEM + (body.json ? JSON_SYSTEM : ""),
    messages,
  };
  if (FALLBACK_MODELS.has(model)) {
    // If the model declines a request, the API retries it on a suitable fallback model.
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }

  // Wait for the first event so that bad keys, rate limits and invalid
  // requests come back as proper HTTP errors instead of a broken stream.
  let events;
  let first;
  try {
    const stream = client.beta.messages.stream(params);
    events = stream[Symbol.asyncIterator]();
    first = await events.next();
  } catch (err) {
    const [status, code] = errorCode(err);
    console.error("coach request failed:", status, err?.message);
    return json(status, { error: code });
  }

  const enc = new TextEncoder();
  const line = (obj) => enc.encode(JSON.stringify(obj) + "\n");
  let stop = null;
  const handle = (event, controller) => {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      controller.enqueue(line({ t: event.delta.text }));
    } else if (event.type === "message_delta" && event.delta.stop_reason) {
      stop = event.delta.stop_reason;
    }
  };

  const out = new ReadableStream({
    async start(controller) {
      try {
        if (!first.done) handle(first.value, controller);
        for (let r = await events.next(); !r.done; r = await events.next()) handle(r.value, controller);
        controller.enqueue(line({ done: true, stop }));
      } catch (err) {
        console.error("coach stream failed:", err?.message);
        controller.enqueue(line({ error: errorCode(err)[1] }));
      }
      controller.close();
    },
    async cancel() {
      await events.return?.();
    },
  });

  return new Response(out, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
