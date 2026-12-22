// A per-visitor rate limit that works on a pages.dev address (spec behaviors 54 to 57). Cloudflare's
// rate-limiting rules need a custom domain, so the count lives in Cloudflare's cache instead: one small entry
// for each visitor and minute. The cache belongs to one data center and the count isn't exact under a burst of
// parallel requests; the site key's daily spending limit is the hard stop.

export const RATE = {
  MAX: 10, // questions per visitor in one window
  WINDOW_S: 60,
};

// The visitor's address is hashed, so the cache never holds the address itself.
async function hash(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Count this question. Returns 0 when it may go ahead, or the seconds to wait when the visitor is over the
// limit. `cache` is Cloudflare's caches.default, or a stand-in with match() and put() in the tests.
export async function secondsToWait(cache, siteOrigin, address, now = Date.now(), rate = RATE) {
  const seconds = Math.floor(now / 1000);
  const minute = Math.floor(seconds / rate.WINDOW_S);
  const entry = `${siteOrigin}/rate-limit/${await hash(address)}/${minute}`;
  const saved = await cache.match(entry);
  const count = saved ? Number(await saved.text()) : 0;
  if (count >= rate.MAX) return (minute + 1) * rate.WINDOW_S - seconds;
  await cache.put(entry, new Response(String(count + 1), { headers: { "Cache-Control": `max-age=${rate.WINDOW_S}` } }));
  return 0;
}
