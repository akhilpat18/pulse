// Runs handleCoach against a fake Gemini API (no key or network needed): node test/coach.test.js
import assert from "node:assert/strict";
import { handleCoach } from "../lib/coach.js";

const chunk = (text, finishReason) => ({
  candidates: [{ content: { role: "model", parts: text == null ? [] : [{ text }] }, ...(finishReason ? { finishReason } : {}), index: 0 }],
});
const sse = (chunks) => chunks.map((c) => `data: ${JSON.stringify(c)}\r\n\r\n`).join("");

let lastUrl, lastBody;
const fake = (respond) => {
  globalThis.fetch = async (url, init) => {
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
assert.match(lastUrl, /\/v1beta\/models\/gemini-3\.8-flash:streamGenerateContent/);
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
  assert.deepEqual(seen, ["gemini-3.8-flash", "gemini-flash-latest"]);
  fake(apiErr(404, "NOT_FOUND", "model not found"));
  res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env);
  assert.equal(res.status, 502); assert.deepEqual(await res.json(), { error: "upstream_error", gemini_status: 404 });
}

// 7. model override
fake(ok([chunk("ok", "STOP")]));
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env, GEMINI_MODEL: "gemini-other" });
await res.text();
assert.match(lastUrl, /models\/gemini-other:streamGenerateContent/);

console.log("all coach tests passed");
