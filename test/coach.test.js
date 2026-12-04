// Runs handleCoach against a fake Anthropic API (no key or network needed): node test/coach.test.js
import assert from "node:assert/strict";
import { handleCoach } from "../lib/coach.js";

const sse = (events) =>
  events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join("");
const reply = (text, stop = "end_turn") =>
  sse([
    { type: "message_start", message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, usage: { input_tokens: 5, output_tokens: 0 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    ...text.map((t) => ({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: t } })),
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: stop }, usage: { output_tokens: 3 } },
    { type: "message_stop" },
  ]);

let lastBody;
const fakeFetch = (respond) => async (url, init) => {
  lastBody = JSON.parse(init.body);
  return respond(url, init);
};
const ok = (body) => () => new Response(body, { headers: { "content-type": "text/event-stream" } });
const req = (body, headers = {}) =>
  new Request("http://x/api/coach", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const lines = async (res) => (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
const env = { ANTHROPIC_API_KEY: "test-key" };

// 1. streams text, sends the right request
let res = await handleCoach(req({ messages: [{ role: "assistant", content: "Hi!" }, { role: "user", content: "Plan my day" }] }), env, { fetch: fakeFetch(ok(reply(["Morning: ", "walk."]))) });
assert.equal(res.status, 200);
assert.deepEqual(await lines(res), [{ t: "Morning: " }, { t: "walk." }, { done: true, stop: "end_turn" }]);
assert.equal(lastBody.model, "claude-opus-5-5");
assert.equal(lastBody.fallbacks, "default");
assert.deepEqual(lastBody.messages, [{ role: "user", content: "Plan my day" }], "leading assistant turn dropped");

// 2. image goes on the last user turn
res = await handleCoach(req({ messages: [{ role: "user", content: "Check my form" }], images: [{ media_type: "image/jpeg", data: "QUJD" }], json: true }), env, { fetch: fakeFetch(ok(reply(["{}"]))) });
await res.text();
assert.equal(lastBody.messages[0].content[0].type, "image");
assert.equal(lastBody.messages[0].content[1].text, "Check my form");
assert.match(lastBody.system, /only the JSON value/);

// 3. refusal reported
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env, { fetch: fakeFetch(ok(reply([], "refusal"))) });
assert.deepEqual(await lines(res), [{ done: true, stop: "refusal" }]);

// 4. API errors become HTTP errors
const apiErr = (status, type) => () => new Response(JSON.stringify({ type: "error", error: { type, message: "nope" } }), { status, headers: { "content-type": "application/json" } });
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), env, { fetch: fakeFetch(apiErr(401, "authentication_error")) });
assert.equal(res.status, 500); assert.deepEqual(await res.json(), { error: "not_configured" });
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env }, { fetch: fakeFetch(apiErr(429, "rate_limit_error")) });
assert.equal(res.status, 429); assert.deepEqual(await res.json(), { error: "rate_limited" });

// 5. input checks, missing key, access code
assert.equal((await handleCoach(req({ messages: [] }), env)).status, 400);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x".repeat(40001) }] }), env)).status, 400);
assert.equal((await handleCoach(req({ messages: [{ role: "system", content: "x" }] }), env)).status, 400);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x" }], images: [{ media_type: "text/html", data: "x" }] }), env)).status, 400);
assert.equal((await handleCoach(new Request("http://x/api/coach"), env)).status, 405);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), {})).status, 500);
assert.equal((await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env, ACCESS_CODE: "abc" })).status, 401);
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }, { "x-access-code": "abc" }), { ...env, ACCESS_CODE: "abc" }, { fetch: fakeFetch(ok(reply(["ok"]))) });
assert.equal(res.status, 200); await res.text();

// 6. other model: no fallbacks
res = await handleCoach(req({ messages: [{ role: "user", content: "x" }] }), { ...env, COACH_MODEL: "claude-haiku-5-5" }, { fetch: fakeFetch(ok(reply(["ok"]))) });
await res.text();
assert.equal(lastBody.model, "claude-haiku-5-5"); assert.equal(lastBody.fallbacks, undefined);

console.log("all coach tests passed");
