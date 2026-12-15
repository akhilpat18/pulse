// Runs handleCoach against a fake Gemini API (no key or network needed): node test/coach.test.js
import assert from "node:assert/strict";
import { handleCoach } from "../lib/coach.js";

const chunk = (text, finishReason) => ({
  candidates: [{ content: { role: "model", parts: text == null ? [] : [{ text }] }, ...(finishReason ? { finishReason } : {}), index: 0 }],
});
const sse = (chunks) => chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join("");

let lastUrl, lastBody;
let modelList = { models: [] };
const listResponse = () => new Response(JSON.stringify(modelList), { headers: { "content-type": "application/json" } });
const fake = (respond) => {
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("/models?")) return listResponse();
    lastUrl = String(url);
    lastBody = JSON.parse(init.body);
    return respond();
  };
};
const ok = (chunks) => () => new Response(sse(chunks), { headers: { "content-type": "text/event-stream" } });
const apiErr = (code, status, message) => () =>
  new Response(JSON.stringify({ error: { code, status, message } }), { status: code, headers: { "content-type": "application/json" } });

const req = (body, headers = {}) =>
  new Request("http://x/api/coach", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const lines = async (res) => (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
const env = { GEMINI_API_KEY: "test-key" };

// 1. streams text, sends the right request
fake(ok([chunk("Morning: "), chunk("walk.", "STOP")]));
let res = await handleCoach(req({ messages: [{ role: "assistant", content: "Hi!" }, { role: "user", content: "Plan my day" }] }), env);
assert.equal(res.status, 200);
assert.deepEqual(await lines(res), [{ t: "Morning: " }, { t: "walk." }, { done: true, stop: "stop" }]);
assert.match(lastUrl, /\/v1beta\/models\/gemini-flash-lite-latest:streamGenerateContent/);
assert.deepEqual(lastBody.contents, [{ role: "user", parts: [{ text: "Plan my day" }] }], "leading assistant turn dropped");
assert.match(JSON.stringify(lastBody.systemInstruction), /You are Pulse/);

// 2. assistant -> model role, same-side turns merged, image on the last user turn, JSON mode
fake(ok([chunk("{}", "STOP")]));
res = await handleCoach(req({
  messages: [{ role: "user", content: "a" }, { role: "assistant", content: "b" }, { role: "assistant", content: "c" }, { role: "user", content: "Check my form" }],
  images: [{ media_type: "image/jpeg", data: "QUJD" }], json: true,
}), env);
await res.text();
assert.deepEqual(lastBody.contents.map((c) => c.role), ["user", "model", "user"]);
assert.equal(lastBody.contents[1].parts[0].text, "b\n\nc");
assert.deepEqual(lastBody.contents[2].parts[0], { inlineData: { mimeType: "image/jpeg", data: "QUJD" } });
assert.equal(lastBody.contents[2].parts[1].text, "Check my form");
assert.equal(lastBody.generationConfig.responseMimeType, "application/json");

// 3. blocked answers are reported as a refusal
fake(ok([chunk(null, "SAFETY")]));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
assert.deepEqual(await lines(res), [{ done: true, stop: "refusal" }]);
fake(ok([{ promptFeedback: { blockReason: "PROHIBITED_CONTENT" } }]));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
assert.deepEqual(await lines(res), [{ done: true, stop: "refusal" }]);

// 4. API errors become HTTP errors
fake(apiErr(400, "INVALID_ARGUMENT", "API key not valid. Please pass a valid API key."));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
assert.equal(res.status, 500); assert.equal((await res.json()).error, "not_configured");
fake(apiErr(429, "RESOURCE_EXHAUSTED", "Quota exceeded"));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
assert.equal(res.status, 429); assert.equal((await res.json()).error, "rate_limited");

// 5. input checks, missing key, access code
assert.equal((await handleCoach(req({ messages: [] }), env)).status, 400);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x".repeat(40001) }] }), env)).status, 400);
assert.equal((await handleCoach(req({ messages: [{ role: "system", content: "x" }] }), env)).status, 400);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x" }], images: [{ media_type: "text/html", data: "x" }] }), env)).status, 400);
assert.equal((await handleCoach(new Request("http://x/api/coach"), env)).status, 405);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), {})).status, 500);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env, ACCESS_CODE: "abc" })).status, 401);
fake(ok([chunk("ok", "STOP")]));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }, { "x-access-code": "abc" }), { ...env, ACCESS_CODE: "abc" });
assert.equal(res.status, 200); await res.text();

// 6. falls back to another model when the first one isn't found
{
  const seen = [];
  globalThis.fetch = async (url, init) => {
    seen.push(String(url).match(/models\/([^:]+):/)[1]);
    return seen.length === 1 ? apiErr(404, "NOT_FOUND", "model not found")() : ok([chunk("hi", "STOP")])();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
  assert.deepEqual(await lines(res), [{ t: "hi" }, { done: true, stop: "stop" }]);
  assert.deepEqual(seen, ["gemini-flash-lite-latest", "gemini-flash-latest"]);
  fake(apiErr(404, "NOT_FOUND", "model not found"));
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
  assert.equal(res.status, 502);
  const e = await res.json();
  assert.equal(e.error, "upstream_error"); assert.equal(e.gemini_status, 404); assert.match(e.gemini_message, /model not found/);
}

// 7. when every guessed model is missing, asks Google which models exist and uses one
{
  modelList = { models: [
    { name: "models/gemini-9-flash-lite", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-9-flash", supportedGenerationMethods: ["generateContent"] },
    { name: "models/gemini-9-flash-image", supportedGenerationMethods: ["generateContent"] },
    { name: "models/text-embedding-9", supportedGenerationMethods: ["embedContent"] },
  ] };
  const seen = [];
  globalThis.fetch = async (url) => {
    if (String(url).includes("/models?")) return listResponse();
    const m = String(url).match(/models\/([^:]+):/)[1];
    seen.push(m);
    return m === "gemini-9-flash" ? ok([chunk("found", "STOP")])() : apiErr(404, "NOT_FOUND", "model not found")();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
  assert.deepEqual(await lines(res), [{ t: "found" }, { done: true, stop: "stop" }]);
  assert.equal(seen.at(-1), "gemini-9-flash");
  // next request goes straight to the discovered model
  seen.length = 0;
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
  await res.text();
  assert.deepEqual(seen, ["gemini-9-flash"]);
}

// 8. when a model's free limit runs out, switches to the next and rests that one
{
  const env2 = { ...env, GEMINI_MODEL: "gemini-quota-a" };
  const seen = [];
  globalThis.fetch = async (url) => {
    if (String(url).includes("/models?")) return listResponse();
    const m = String(url).match(/models\/([^:]+):/)[1];
    seen.push(m);
    return m === "gemini-quota-a" ? apiErr(429, "RESOURCE_EXHAUSTED", "quota")() : ok([chunk("switched", "STOP")])();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env2);
  assert.deepEqual(await lines(res), [{ t: "switched" }, { done: true, stop: "stop" }]);
  assert.equal(seen[0], "gemini-quota-a"); assert.notEqual(seen[1], "gemini-quota-a");
  seen.length = 0;
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env2);
  await res.text();
  assert.equal(seen.length, 1); assert.notEqual(seen[0], "gemini-quota-a", "resting model skipped");
  // every model out of quota -> rate_limited, even if some were "not found"
  globalThis.fetch = async (url) => {
    if (String(url).includes("/models?")) return listResponse();
    return /gemini-2\.0/.test(String(url)) ? apiErr(404, "NOT_FOUND", "nope")() : apiErr(429, "RESOURCE_EXHAUSTED", "quota")();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env2);
  assert.equal(res.status, 429); assert.equal((await res.json()).error, "rate_limited");
}

// 9. asks Gemini 3 models for less thinking; retries without it if a model rejects that
{
  const bodies = [];
  globalThis.fetch = async (url, init) => {
    const b = JSON.parse(init.body); bodies.push(b);
    return b.generationConfig?.thinkingConfig ? apiErr(400, "INVALID_ARGUMENT", "thinking not supported")() : ok([chunk("ok", "STOP")])();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env, GEMINI_MODEL: "gemini-3.8-flash" });
  assert.deepEqual(await lines(res), [{ t: "ok" }, { done: true, stop: "stop" }]);
  assert.equal(bodies[0].generationConfig.thinkingConfig.thinkingLevel, "LOW");
  assert.equal(bodies[1].generationConfig.thinkingConfig, undefined);
}

// 10. a JSON reply cut off part-way is asked for again, and sent whole
{
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) {
      // first answer breaks off with a garbled chunk
      return new Response(`data: ${JSON.stringify(chunk('{"items":['))}\r\n\r\ndata: {not json\r\n\r\n`, { headers: { "content-type": "text/event-stream" } });
    }
    return ok([chunk('{"items":'), chunk('[1,2]}', "STOP")])();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }], json: true }), { ...env, GEMINI_MODEL: "gemini-json" });
  assert.equal(res.status, 200);
  assert.deepEqual(await lines(res), [{ t: '{"items":[1,2]}' }, { done: true, stop: "stop" }]);
  assert.equal(calls, 2);
}

// 10b. a busy model that drops a reply is rested: the retry goes to another model,
//      for JSON replies and for chat replies that haven't shown anything yet
{
  const busy = `data: ${JSON.stringify(chunk(""))}\r\n\r\ndata: {"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}\r\n\r\n`;
  for (const json of [true, false]) {
    const seen = [];
    globalThis.fetch = async (url) => {
      if (String(url).includes("/models?")) return listResponse();
      const m = String(url).match(/models\/([^:]+):/)[1]; seen.push(m);
      return m === "gemini-busy-" + json
        ? new Response(busy, { headers: { "content-type": "text/event-stream" } })
        : ok([chunk("{}", "STOP")])();
    };
    res = await handleCoach(req({ messages: [{ role: "user", content: "x" }], json }), { ...env, GEMINI_MODEL: "gemini-busy-" + json });
    assert.equal(res.status, 200);
    assert.deepEqual(await lines(res), [{ t: "{}" }, { done: true, stop: "stop" }], "json=" + json);
    const b = "gemini-busy-" + json;
    // JSON replies ask the busy model twice more before moving on; chat moves on at once.
    if (json) assert.deepEqual(seen.slice(0, 4).map((m) => m === b), [true, true, true, false]);
    else { assert.equal(seen[0], b); assert.notEqual(seen[1], b); }
  }
}

// 10c. a JSON reply cut off once by a busy spike is asked again from the same model
{
  const busy = `data: ${JSON.stringify(chunk(""))}\r\n\r\ndata: {"error":{"code":503,"message":"high demand","status":"UNAVAILABLE"}}\r\n\r\n`;
  const seen = [];
  globalThis.fetch = async (url) => {
    if (String(url).includes("/models?")) return listResponse();
    seen.push(String(url).match(/models\/([^:]+):/)[1]);
    return seen.length === 1 ? new Response(busy, { headers: { "content-type": "text/event-stream" } }) : ok([chunk('{"a":1}', "STOP")])();
  };
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }], json: true }), { ...env, GEMINI_MODEL: "gemini-spiky" });
  assert.deepEqual(await lines(res), [{ t: '{"a":1}' }, { done: true, stop: "stop" }]);
  assert.deepEqual(seen, ["gemini-spiky", "gemini-spiky"]);
}

// 11. model override
fake(ok([chunk("ok", "STOP")]));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env, GEMINI_MODEL: "gemini-other" });
await res.text();
assert.match(lastUrl, /models\/gemini-other:streamGenerateContent/);

console.log("all coach tests passed");
