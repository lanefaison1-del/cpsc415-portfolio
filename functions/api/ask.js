// Cloudflare Pages Function: POST /api/ask (spec component 3). Ported from Prof. Kousen's
// kousenit/functions/api/ask.js with two differences: it calls OpenRouter instead of OpenAI, and it has no
// moderation check and no question logging (spec, Out of scope). It also limits each visitor (_limit.js) and checks
// every answer before sending it (_check.js), so the answer arrives all at once instead of word by word. The
// instructions come from build.py and are added here, on the server; the browser never sees or supplies them.
import { SYSTEM_PROMPT } from "./_prompt.js";
import {
  LIMITS,
  DEFAULT_MODEL,
  corsHeaders,
  jsonResponse,
  sanitizeMessages,
  chatRequest,
  fetchWithTimeout,
  readAnswer,
  openAiSseToText,
} from "./_lib.js";
import { secondsToWait } from "./_limit.js";
import { HELD_BACK, problemsWith } from "./_check.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const NOT_CONFIGURED = "The assistant is not configured yet.";
const UNAVAILABLE = "The assistant is unavailable right now. Please try again.";
const TOO_MANY = "Too many questions at once. Please wait a minute and try again.";

function headersFor(request) {
  return corsHeaders(request.headers.get("Origin") || "", new URL(request.url).origin);
}

// Seconds this visitor must wait, or 0. Cloudflare sets CF-Connecting-IP itself, so a visitor can't fake it.
// If the cache fails, the question goes through: the key's daily limit still holds (behavior 57).
async function waitFor(request) {
  try {
    const address = request.headers.get("CF-Connecting-IP") || "unknown";
    return await secondsToWait(caches.default, new URL(request.url).origin, address);
  } catch (err) {
    console.error("rate limit unavailable:", err?.name || "error");
    return 0;
  }
}

export function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: headersFor(request) });
}

export async function onRequestPost({ request, env }) {
  const headers = headersFor(request);
  if (!env.OPENROUTER_API_KEY) return jsonResponse({ error: NOT_CONFIGURED }, 500, headers);

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid request." }, 400, headers);
  }
  const result = sanitizeMessages(body?.messages);
  if (result.error) return jsonResponse({ error: result.error }, result.status, headers);

  const wait = await waitFor(request);
  if (wait > 0) return jsonResponse({ error: TOO_MANY }, 429, { ...headers, "Retry-After": String(wait) });

  let upstream;
  try {
    upstream = await fetchWithTimeout(
      OPENROUTER_URL,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify(chatRequest(result.messages, env.CHAT_MODEL || DEFAULT_MODEL, SYSTEM_PROMPT)),
      },
      LIMITS.TIMEOUT_MS
    );
  } catch (err) {
    console.error("OpenRouter request failed:", err?.name || "error"); // the error name only, never the key
    return jsonResponse({ error: UNAVAILABLE }, 502, headers);
  }
  if (!upstream.ok || !upstream.body) {
    console.error("OpenRouter returned status", upstream.status);
    return jsonResponse({ error: UNAVAILABLE }, 502, headers);
  }

  let answer;
  try {
    const text = upstream.body.pipeThrough(new TextDecoderStream()).pipeThrough(openAiSseToText());
    answer = await readAnswer(text, LIMITS.ANSWER_MS);
  } catch (err) {
    console.error("Reading the answer failed:", err?.name || "error");
    return jsonResponse({ error: UNAVAILABLE }, 502, headers);
  }
  if (!answer.trim()) return jsonResponse({ error: UNAVAILABLE }, 502, headers);

  const problems = problemsWith(answer, SYSTEM_PROMPT, result.messages);
  if (problems.length > 0) {
    console.error("answer held back:", problems.join("; ")); // the reasons only, never the answer (behavior 60)
    answer = HELD_BACK;
  }
  return new Response(answer, {
    headers: { ...headers, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
