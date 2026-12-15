// Server logic for POST /api/coach, called by the Cloudflare Worker
// (cloudflare/worker.js) after its rate limits.
//
// The browser never sees the Gemini API key. It sends the conversation
// (and optionally one camera photo) here, and gets the reply back as
// newline-delimited JSON:
//   {"t":"text chunk"}            many times, as the reply is written
//   {"done":true,"stop":"..."}    once at the end ("refusal" if Gemini blocked it)
//   {"error":"code"}              if something fails after streaming began
// Errors before streaming starts come back as a normal HTTP error with
// {"error":"code"}.

import { GoogleGenAI, ApiError } from "@google/genai";

// Flash-Lite starts answering in about a second and has the most free quota.
const DEFAULT_MODEL = "gemini-flash-lite-latest";
// Tried in order when a model isn't available to this key (404), is busy (5xx)
// or has used up its free limit (429). Each model has its own free limit.
// gemini-3.8-flash goes last: it often takes 20s+ to start answering.
const FALLBACK_MODELS = [
  "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash", "gemini-3.8-flash",
];
const MAX_ATTEMPTS = 8;
// Don't keep the visitor waiting on a slow model: give up and try another.
// Wait at most this long for a model to start answering. Fast models start in
// about a second; plans (JSON) can take a little longer to begin.
const FIRST_CHUNK_MS = 7_000;
const FIRST_CHUNK_JSON_MS = 12_000;
// Skip a model for this long after it was too slow to start.
const SLOW_REST_MS = 5 * 60_000;
const TRY_BUDGET_MS = 38_000; // don't start another model after this much time
const SLOW = Symbol("slow");
// How long to skip a model after it says its limit is used up.
const COOLDOWN_MS = 60_000;
const cooldown = new Map(); // model -> time it can be tried again
// Gemini finish/block reasons that mean "the model would not answer this".
const BLOCKED = new Set([
  "SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "IMAGE_SAFETY", "OTHER",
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

// Turn the page's {role, content} list into Gemini "contents".
function readContents(body) {
  if (!Array.isArray(body.messages)) return null;
  let total = 0;
  const contents = [];
  for (const m of body.messages.slice(-MAX_MESSAGES)) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) return null;
    if (typeof m.content !== "string" || !m.content.trim()) continue;
    total += m.content.length;
    const role = m.role === "assistant" ? "model" : "user";
    const prev = contents[contents.length - 1];
    // Merge back-to-back turns from the same side into one turn.
    if (prev && prev.role === role) prev.parts[0].text += "\n\n" + m.content;
    else contents.push({ role, parts: [{ text: m.content }] });
  }
  while (contents.length && contents[0].role !== "user") contents.shift();
  if (!contents.length || contents[contents.length - 1].role !== "user") return null;
  if (total > MAX_TEXT_CHARS) return null;

  const images = Array.isArray(body.images) ? body.images : [];
  if (images.length > MAX_IMAGES) return null;
  const imageParts = [];
  for (const img of images) {
    if (!img || !IMAGE_TYPES.has(img.media_type)) return null;
    if (typeof img.data !== "string" || !img.data || img.data.length > MAX_IMAGE_BASE64) return null;
    imageParts.push({ inlineData: { mimeType: img.media_type, data: img.data } });
  }
  if (imageParts.length) {
    const last = contents[contents.length - 1];
    last.parts = [...imageParts, ...last.parts];
  }
  return contents;
}

const statusOf = (err) => (err instanceof ApiError ? err.status : undefined);

// Start a streamed reply and wait for its first chunk, but not forever.
async function startStream(ai, model, contents, config, waitMs = FIRST_CHUNK_MS) {
  let timer;
  const slow = new Promise((_, reject) => { timer = setTimeout(() => reject(SLOW), waitMs); });
  let chunks;
  const go = (async () => {
    const stream = await ai.models.generateContentStream({ model, contents, config });
    chunks = stream[Symbol.asyncIterator]();
    return { chunks, first: await chunks.next() };
  })();
  try {
    return await Promise.race([go, slow]);
  } catch (err) {
    if (err === SLOW) { go.then(() => chunks?.return?.(), () => {}); }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Ask Google which models this key can use, and pick a Flash text model.
let discovered = null;
async function discoverModels(apiKey) {
  if (discovered) return discovered;
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000", {
      headers: { "x-goog-api-key": apiKey },
    });
    if (!r.ok) return [];
    const data = await r.json();
    const names = (data.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((n) => /flash/.test(n) && !/image|tts|audio|live|embed|preview-\d{2}-\d{2}/.test(n));
    // Plain Flash before Flash-Lite, newest version first.
    const ver = (n) => parseFloat((n.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || "0");
    names.sort((x, y) => (/lite/.test(x) - /lite/.test(y)) || ver(y) - ver(x) || x.length - y.length);
    if (names.length) discovered = names.slice(0, 6);
    return names.slice(0, 6);
  } catch {
    return [];
  }
}

function errorCode(err) {
  if (err instanceof ApiError) {
    const msg = String(err.message || "");
    if (err.status === 429) return [429, "rate_limited"];
    if (err.status === 401 || err.status === 403 || /api key/i.test(msg)) return [500, "not_configured"];
    if (err.status === 400) return [400, "bad_request"];
  }
  if (/took too long|high demand|UNAVAILABLE|overloaded/i.test(String(err?.message))) return [503, "rate_limited"];
  return [502, "upstream_error"];
}

/**
 * @param {Request} request
 * @param {Record<string, string | undefined>} env  GEMINI_API_KEY, optional GEMINI_MODEL and ACCESS_CODE
 * @returns {Promise<Response>}
 */
export async function handleCoach(request, env) {
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!env.GEMINI_API_KEY) return json(500, { error: "not_configured" });
  if (env.ACCESS_CODE && request.headers.get("x-access-code") !== env.ACCESS_CODE) {
    return json(401, { error: "bad_access_code" });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "bad_request" });
  }
  const contents = body && typeof body === "object" ? readContents(body) : null;
  if (!contents) return json(400, { error: "bad_request" });

  // v1beta is the endpoint AI Studio keys and Google's own examples use; the
  // SDK's default (v1) returns 404 for the current Gemini models.
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, apiVersion: "v1beta" });
  const config = {
    systemInstruction: SYSTEM + (body.json ? JSON_SYSTEM : ""),
    maxOutputTokens: 8000,
  };
  if (body.json) config.responseMimeType = "application/json";

  const started = Date.now();
  // Which models were tried and how each went (model names and timings only),
  // sent back in an x-pulse-trace header to help diagnose slow replies.
  const trace = [];
  const waitMs = body.json ? FIRST_CHUNK_JSON_MS : FIRST_CHUNK_MS;
  // A model that broke off a reply is given a short rest so the next try uses another.
  const rest = (m) => { if (m) cooldown.set(m, Math.max(cooldown.get(m) || 0, Date.now() + 30_000)); };
  const openStream = async (prefer) => {
    // Wait for the first chunk so that bad keys, quota limits and invalid
    // requests come back as proper HTTP errors instead of a broken stream.
    // If the model isn't available to this key or is overloaded, try the next one.
    // Order: your GEMINI_MODEL, then any model found earlier, then the guesses;
    // models whose limit ran out in the last minute go to the back.
    const now = Date.now();
    const resting = (m) => (cooldown.get(m) || 0) > now;
    const ordered = [...new Set([
      ...(env.GEMINI_MODEL ? [env.GEMINI_MODEL] : []), DEFAULT_MODEL, ...FALLBACK_MODELS, ...(discovered || []),
    ])];
    const models = [...ordered.filter((m) => !resting(m)), ...ordered.filter(resting)];
    // Ask a model that was cut off by a passing "high demand" spike again first.
    if (prefer) models.unshift(prefer);
    let chunks;
    let first;
    let lastErr;
    let limited = null; // the last "limit used up" error, if any
    let lastModel;
    const tried = new Set();
    let lookedUp = false;
    for (let i = 0; i < models.length && tried.size < MAX_ATTEMPTS; i++) {
      const model = models[i];
      if (tried.has(model)) continue;
      tried.add(model);
      // Once the guesses run out on "not found", ask Google which models exist.
      if (i === models.length - 1 && !discovered && !lookedUp) {
        lookedUp = true;
        for (const m of await discoverModels(env.GEMINI_API_KEY)) if (!tried.has(m)) models.push(m);
      }
      if (Date.now() - started > TRY_BUDGET_MS) break;
      const t0 = Date.now();
      try {
        // Less "thinking" so replies start sooner; Gemini 3 takes a level, 2.5 a budget.
        const thinking = /gemini-3/.test(model)
          ? { thinkingLevel: "LOW" }
          : /gemini-2\.5-flash/.test(model) ? { thinkingBudget: 0 } : null;
        let it;
        try {
          it = await startStream(ai, model, contents, thinking ? { ...config, thinkingConfig: thinking } : config, waitMs);
        } catch (err) {
          // A model that doesn't accept the thinking setting: ask again without it.
          if (!thinking || statusOf(err) !== 400 || /api key/i.test(String(err?.message))) throw err;
          it = await startStream(ai, model, contents, config, waitMs);
        }
        ({ chunks, first } = it);
        trace.push(`${model} ok ${Date.now() - t0}ms`);
        lastModel = model;
        lastErr = null;
        cooldown.delete(model);
        break;
      } catch (err) {
        trace.push(`${model} ${err === SLOW ? "slow" : statusOf(err) ?? "err"} ${Date.now() - t0}ms`);
        if (err === SLOW) {
          cooldown.set(model, Date.now() + SLOW_REST_MS);
          lastErr = new Error(`${model} took too long to start answering`);
          console.error(lastErr.message);
          continue;
        }
        lastErr = err;
        console.error(`coach request to ${model} failed:`, statusOf(err), err?.message);
        const s = statusOf(err);
        if (s === 429) {
          limited = err;
          cooldown.set(model, Date.now() + COOLDOWN_MS);
          continue;
        }
        // Not available to this key: don't ask for it again for an hour.
        if (s === 404) cooldown.set(model, Date.now() + 60 * 60_000);
        if (s !== 404 && s !== 500 && s !== 503) break;
      }
    }
    // If any model was only out of quota, say so rather than "not found".
    if (lastErr && limited && statusOf(lastErr) !== 400 && statusOf(lastErr) !== 401 && statusOf(lastErr) !== 403) {
      lastErr = limited;
    }
    if (lastErr) {
      const [status, code] = errorCode(lastErr);
      // Gemini's HTTP status (no message text) helps diagnose problems from the browser.
      return { response: json(status, {
        error: code,
        gemini_status: statusOf(lastErr) ?? null,
        // Google's error text (never contains the key) and the models tried.
        gemini_message: String(lastErr?.message || "").slice(0, 300),
        tried: [...tried],
      }) };
    }
    return { chunks, first, model: lastModel };
  };

  const textOf = (chunk) => (chunk.candidates?.[0]?.content?.parts || [])
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("");
  const stopOf = (chunk, stop) => {
    if (chunk.promptFeedback?.blockReason) return "refusal";
    const reason = chunk.candidates?.[0]?.finishReason;
    if (!reason) return stop;
    return BLOCKED.has(reason) ? "refusal" : reason.toLowerCase();
  };
  const enc = new TextEncoder();
  const line = (obj) => enc.encode(JSON.stringify(obj) + "\n");
  const ndjson = (body) => new Response(body, {
    headers: {
      "x-pulse-trace": trace.join(", ").replace(/[^\x20-\x7e]/g, " ").slice(0, 1500),
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });

  // JSON replies (the Plan and Train tabs, meals, posture) are only useful
  // whole, so collect the full reply here and ask again if Google drops it
  // part-way, instead of sending the app half a reply.
  if (body.json) {
    let lastStreamErr;
    const cuts = new Map(); // model -> times its reply broke off
    let prefer;
    for (let round = 0; round < 4; round++) {
      if (round && Date.now() - started > TRY_BUDGET_MS) break;
      const o = await openStream(prefer);
      if (o.response) return o.response;
      let text = "";
      let stop = null;
      try {
        for (let r = o.first; !r.done; r = await o.chunks.next()) {
          text += textOf(r.value);
          stop = stopOf(r.value, stop);
        }
      } catch (err) {
        lastStreamErr = err;
        trace.push(`${o.model} cut off: ${statusOf(err) ?? ""} ${String(err?.message || "").slice(0, 120)}`);
        console.error(`coach JSON reply from ${o.model} cut off, asking again:`, statusOf(err), err?.message);
        // A busy spike usually passes in a moment: ask the same (fast) model
        // again up to twice before resting it and trying slower ones.
        const n = (cuts.get(o.model) || 0) + 1;
        cuts.set(o.model, n);
        if (n <= 2) {
          prefer = o.model;
          await new Promise((r) => setTimeout(r, 300 * n));
        } else {
          prefer = undefined;
          rest(o.model);
        }
        continue;
      }
      return ndjson([...(text ? [JSON.stringify({ t: text })] : []), JSON.stringify({ done: true, stop })].join("\n") + "\n");
    }
    const [status, code] = errorCode(lastStreamErr);
    return json(status, { error: code, gemini_message: String(lastStreamErr?.message || "").slice(0, 300) });
  }

  const opened = await openStream();
  if (opened.response) return opened.response;
  let { chunks, first, model } = opened;

  let stop = null;
  const out = new ReadableStream({
    async start(controller) {
      let sent = false;
      for (let round = 0; ; round++) {
        try {
          for (let r = first; !r.done; r = await chunks.next()) {
            const text = textOf(r.value);
            if (text) { controller.enqueue(line({ t: text })); sent = true; }
            stop = stopOf(r.value, stop);
          }
          controller.enqueue(line({ done: true, stop }));
          break;
        } catch (err) {
          console.error(`coach stream from ${model} failed:`, statusOf(err), err?.message);
          rest(model);
          // Nothing shown yet: quietly ask another model instead.
          if (!sent && round < 2 && Date.now() - started < TRY_BUDGET_MS) {
            const again = await openStream();
            if (!again.response) { ({ chunks, first, model } = again); continue; }
          }
          controller.enqueue(line({ error: errorCode(err)[1] }));
          break;
        }
      }
      controller.close();
    },
    async cancel() {
      await chunks.return?.();
    },
  });

  return ndjson(out);
}
