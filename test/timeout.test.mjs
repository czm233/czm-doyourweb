import { test } from "node:test";
import assert from "node:assert/strict";
import { boundedWait } from "../src/timeout.js";

test("a bounded wait passes through the value it waits for", async () => {
  assert.equal(await boundedWait(Promise.resolve(42), 1000, "timeout"), 42);
  assert.equal(await boundedWait(undefined, 1000, "timeout"), undefined);
});

test("a bounded wait passes through the rejection it waits for", async () => {
  await assert.rejects(boundedWait(Promise.reject(new Error("page closed")), 1000, "timeout"), /page closed/);
});

test("a wait that never settles fails with the stale-tab message", async () => {
  const started = Date.now();
  // The plugin unrefs its timers so a stray wait cannot keep DSH alive; the test
  // therefore has to hold the loop open itself until the deadline fires.
  const keepAlive = setTimeout(() => {}, 1000);
  try { await assert.rejects(boundedWait(new Promise(() => {}), 20, "标签已失效"), /标签已失效/); }
  finally { clearTimeout(keepAlive); }
  assert.ok(Date.now() - started < 1000, "the timeout must fire, not wait for the page");
});

test("an aborted turn stops waiting immediately, even before the timeout", async () => {
  const controller = new AbortController();
  const waiting = boundedWait(new Promise(() => {}), 30000, "timeout", controller.signal);
  controller.abort();
  await assert.rejects(waiting, error => error.name === "AbortError" || /已取消/.test(error.message));
});

test("a wait started on an already aborted turn rejects without waiting", async () => {
  const controller = new AbortController();
  controller.abort();
  let settled = false;
  const waiting = boundedWait(new Promise(() => {}), 30000, "timeout", controller.signal)
    .catch(error => { settled = true; throw error; });
  await assert.rejects(waiting);
  assert.equal(settled, true);
});
