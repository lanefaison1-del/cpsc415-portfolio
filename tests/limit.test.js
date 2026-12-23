// Rate limit tests (behaviors 54 to 57) with a stand-in for Cloudflare's cache. No key, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RATE, secondsToWait } from "../functions/api/_limit.js";

const SITE = "https://lane-faison.pages.dev";
const NOW = Date.UTC(2026, 11, 22, 18, 0, 15); // 15 seconds into a minute

function fakeCache() {
  const entries = new Map();
  return {
    entries,
    match: async (key) => entries.get(key)?.clone(),
    put: async (key, response) => void entries.set(key, response),
  };
}

async function askTimes(cache, n, address = "203.0.113.7", now = NOW) {
  const waits = [];
  for (let i = 0; i < n; i++) waits.push(await secondsToWait(cache, SITE, address, now));
  return waits;
}

test("10 questions in a minute go through; the 11th waits for the rest of the minute", async () => {
  const waits = await askTimes(fakeCache(), RATE.MAX + 1);
  assert.deepEqual(waits.slice(0, RATE.MAX), Array(RATE.MAX).fill(0));
  assert.equal(waits[RATE.MAX], 45);
});

test("the next minute starts a new count", async () => {
  const cache = fakeCache();
  await askTimes(cache, RATE.MAX + 1);
  assert.equal(await secondsToWait(cache, SITE, "203.0.113.7", NOW + 45_000), 0);
});

test("one visitor over the limit doesn't block another", async () => {
  const cache = fakeCache();
  await askTimes(cache, RATE.MAX + 1);
  assert.equal(await secondsToWait(cache, SITE, "203.0.113.8", NOW), 0);
});

test("the cache holds a hash, never the address, and the entry expires within a minute", async () => {
  const cache = fakeCache();
  await askTimes(cache, 1);
  const [[key, response]] = [...cache.entries];
  assert.ok(!key.includes("203.0.113.7"));
  assert.match(key, /\/rate-limit\/[0-9a-f]{64}\/\d+$/);
  assert.equal(response.headers.get("Cache-Control"), "max-age=60");
});
