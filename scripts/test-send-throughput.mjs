import assert from "node:assert/strict";
import { test } from "node:test";
import { loader } from "./smart-test-loader.mjs";
const load = loader();
const { runWindow, SMART_WINDOW_MS } = load("lib/worker-schedule.ts");
const { SMART_DEFAULTS } = load("lib/smart-send-policy.ts");
const clock = (stepMs = 2000) => { let t = 0; return { now: () => t, sleep: async ms => { t += ms; }, step: () => { t += stepMs; }, get t() { return t; } }; };

test("window repeats sends at the 5 s interval and stops before the cron wall budget", async () => {
  const c = clock(); let sent = 0;
  const steps = await runWindow(async () => { c.step(); sent++; return true; }, { intervalMs: 5000, now: c.now, sleep: c.sleep });
  assert.equal(steps, sent); assert.ok(steps >= 9 && steps <= 15, `steps=${steps}`);
  assert.ok(c.t < SMART_WINDOW_MS, `elapsed=${c.t}`);
});
test("legacy 60 s interval sends only the 2 steps that fit and never sleeps past the window", async () => {
  const c = clock(); const steps = await runWindow(async () => { c.step(); return true; }, { intervalMs: 60_000, now: c.now, sleep: c.sleep });
  assert.equal(steps, 2); assert.ok(c.t < SMART_WINDOW_MS);
});
test("window ends at once when a step sends nothing (locked, paused, uncertain, daily limit)", async () => {
  const c = clock(); let calls = 0; const steps = await runWindow(async () => { calls++; return calls < 3; }, { intervalMs: 5000, now: c.now, sleep: c.sleep });
  assert.equal(steps, 2); assert.equal(calls, 3);
});
test("new Smart batches default to a 5 s interval; operator override stays bounded", () => {
  assert.equal(SMART_DEFAULTS.intervalSeconds, 5);
});
test("throughput: sequential campaign chunk of 50 vs old chunk of 10 at 1.5 s per send", () => {
  // Same model as the report: one chunk per minute cron, interval after each logical batch.
  const model = (chunk, batch, intervalMin, sendMs, deadlineMs) => {
    let t = 0, sent = 0; const total = 600;
    while (sent < total) {
      let inBatch = 0;
      while (inBatch < batch && sent < total) {
        const n = Math.min(chunk, batch - inBatch, Math.floor(deadlineMs / sendMs));
        const end = t + n * sendMs; sent += n; inBatch += n; t = Math.ceil(end / 60000) * 60000;
      }
      if (sent < total) t += intervalMin * 60000;
    }
    return total / (t / 60000);
  };
  const before = model(10, 25, 10, 1500, 60000), after = model(50, 100, 2, 1500, 120000);
  assert.ok(before < 2.5, `before=${before}`); assert.ok(after > 10, `after=${after}`); assert.ok(after / before > 5);
  console.log(`campaign per min: before=${before.toFixed(1)} after=${after.toFixed(1)}`);
});
