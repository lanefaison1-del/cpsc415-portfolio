// Pure helpers for the /api/ask function, ported from Prof. Kousen's kousenit/functions/api/_lib.js and
// changed to call OpenRouter. They use only standard web APIs (Response, TransformStream, fetch), so
// `node --test` runs them as is. The leading underscore keeps Cloudflare Pages from routing this file.

export const LIMITS = {
  MAX_TURNS: 12, // messages accepted from the browser (behavior 16)
  MAX_CHARS: 4000, // characters kept per message (behavior 16)
  MAX_OUTPUT_TOKENS: 600, // behavior 19
  TIMEOUT_MS: 25000, // no response within 25 seconds is a 502 (behavior 17)
  ANSWER_MS: 30000, // the answer must finish within 30 seconds of starting (behavior 61)
};

export const DEFAULT_MODEL = "xiaomi/mimo-v2.6-flash";
const LOCALHOST = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// CORS: only the site's own address and localhost (behavior 18). Any other origin gets the site's own
// address back, so another site's page can't read the answer.
export function corsHeaders(origin, siteOrigin) {
  const allow = origin === siteOrigin || LOCALHOST.test(origin) ? origin : siteOrigin;
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  };
}

export function jsonResponse(obj, status, headers) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

// Check and normalize the browser's messages (behaviors 15 and 16). Any role other than "assistant" becomes
// "user", so a visitor can't send instructions. Returns { messages } or { error, status }.
export function sanitizeMessages(incoming, limits = LIMITS) {
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return { error: "No message provided.", status: 400 };
  }
  if (incoming.length > limits.MAX_TURNS) {
    return { error: "This conversation is too long. Please start a new one.", status: 400 };
  }
  const messages = [];
  for (const m of incoming) {
    const role = m?.role === "assistant" ? "assistant" : "user";
    const content = typeof m?.content === "string" ? m.content.slice(0, limits.MAX_CHARS).trim() : "";
    if (content) messages.push({ role, content });
  }
  if (messages.length === 0) return { error: "Empty message.", status: 400 };
  return { messages };
}

// The OpenRouter request. The instructions go first, as the system message, added only on the server.
// Settings from spec component 3; the cheap model is pinned to Xiaomi's own endpoint.
export function chatRequest(messages, model, systemPrompt, limits = LIMITS) {
  const body = {
    model,
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    max_tokens: limits.MAX_OUTPUT_TOKENS,
    temperature: 0.2,
    reasoning: { effort: "low" },
    stream: true,
  };
  if (model.startsWith("xiaomi/")) body.provider = { order: ["xiaomi"], allow_fallbacks: false };
  return body;
}

// fetch with a deadline for the response to start. The deadline is cleared once the response arrives;
// readAnswer() below has its own limit for the rest. `doFetch` is injectable for tests.
export async function fetchWithTimeout(url, init, ms, doFetch = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await doFetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Read the whole answer, because the check in _check.js needs all of it. Gives up if it isn't finished in time.
export async function readAnswer(stream, ms) {
  const reader = stream.getReader();
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new DOMException("the answer took too long", "TimeoutError")), ms);
  });
  let text = "";
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), late]);
      if (done) return text;
      text += value;
    }
  } finally {
    clearTimeout(timer);
    reader.cancel().catch(() => {}); // after a timeout, stop the rest of the answer
  }
}

// Parse the OpenAI-format server-sent events that OpenRouter streams and emit only the answer text.
// Reasoning deltas, comment lines (": OPENROUTER PROCESSING") and [DONE] are dropped. Handles a line split
// across chunks.
export function openAiSseToText() {
  let buffer = "";
  return new TransformStream({
    transform(chunk, controller) {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (data === "[DONE]") return;
        try {
          const delta = JSON.parse(data).choices?.[0]?.delta?.content;
          if (delta) controller.enqueue(delta);
        } catch {
          // a keep-alive or partial line
        }
      }
    },
  });
}
