// Chat widget (spec component 4): a floating "Ask about Lane" button that opens a chat panel, sends the
// conversation to /api/ask and shows the answer once it has been checked. Ported from Prof. Kousen's dependency-free
// widget (kousenit layouts/_partials/hooks/head-end/chatbot.html) and his escape-first markdown renderer.
// No framework. Loaded as a module; in Node (tests/render.test.js) only the renderer below runs.

// HTML is escaped before any markdown is applied, so neither a visitor's text nor the model's answer can
// inject markup (behavior 24). Quotes are escaped too: without that, a link such as
// [x](https://a.example/"onmouseover="...) would break out of its href attribute.
export function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g, '<a href="mailto:$1">$1</a>');
}

export function mdToHtml(md) {
  const lines = String(md).split("\n");
  let out = "";
  let inList = false;
  for (const line of lines) {
    const item = line.match(/^\s*[-*]\s+(.*)$/);
    if (item) {
      if (!inList) {
        out += "<ul>";
        inList = true;
      }
      out += "<li>" + inline(item[1]) + "</li>";
      continue;
    }
    if (inList) {
      out += "</ul>";
      inList = false;
    }
    if (line.trim() !== "") out += "<p>" + inline(line) + "</p>";
  }
  if (inList) out += "</ul>";
  return out;
}

const SEEDS = [
  "Should we work together?",
  "What has Lane built by directing coding agents?",
  "What did his capstone team build?",
  "Can Lane write SQL?",
];

function init() {
  const host = document.createElement("div");
  host.innerHTML =
    '<button class="lc-launch" id="lc-launch" aria-haspopup="dialog" aria-controls="lc-panel">Ask about Lane</button>' +
    '<section class="lc-panel" id="lc-panel" role="dialog" aria-label="Ask about Lane: the site assistant" hidden>' +
    '<header class="lc-head"><div><h2>Ask about Lane</h2><p>Answers only from the profile on this page</p></div>' +
    '<button class="lc-close" id="lc-close" aria-label="Close the assistant">&times;</button></header>' +
    '<div class="lc-log" id="lc-log" aria-live="polite"></div>' +
    '<div class="lc-foot"><textarea class="lc-input" id="lc-input" rows="1" aria-label="Your question" ' +
    'placeholder="Ask about Lane\'s work..."></textarea><button class="lc-send" id="lc-send">Send</button></div>' +
    '<p class="lc-note">AI-generated from the profile. For anything else, email lanefaison1@gmail.com.</p>' +
    "</section>";
  document.body.appendChild(host);

  const launch = host.querySelector("#lc-launch");
  const panel = host.querySelector("#lc-panel");
  const log = host.querySelector("#lc-log");
  const input = host.querySelector("#lc-input");
  const send = host.querySelector("#lc-send");
  const history = []; // [{ role: "user" | "assistant", content }]
  let busy = false;

  function open() {
    panel.hidden = false;
    launch.hidden = true;
    if (!log.childNodes.length) renderSeeds();
    input.focus();
  }

  function close() {
    panel.hidden = true;
    launch.hidden = false;
    launch.focus();
  }

  function renderSeeds() {
    const wrap = document.createElement("div");
    wrap.className = "lc-msg lc-bot";
    const intro = document.createElement("p");
    intro.textContent = "Hi! I answer questions about Lane's work from the profile on this page. Try one of these:";
    wrap.appendChild(intro);
    const seeds = document.createElement("div");
    seeds.className = "lc-seeds";
    for (const question of SEEDS) {
      const button = document.createElement("button");
      button.className = "lc-seed";
      button.textContent = question;
      button.addEventListener("click", () => ask(question));
      seeds.appendChild(button);
    }
    wrap.appendChild(seeds);
    log.appendChild(wrap);
  }

  function addMessage(role, html) {
    const el = document.createElement("div");
    el.className = "lc-msg " + (role === "user" ? "lc-user" : "lc-bot");
    el.innerHTML = html;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  async function ask(question) {
    if (busy) return;
    const seeds = log.querySelector(".lc-seeds");
    if (seeds) seeds.parentNode.remove();
    busy = true;
    send.disabled = true;
    addMessage("user", inline(question));
    history.push({ role: "user", content: question });
    log.setAttribute("aria-busy", "true"); // announce the answer once, when it is complete (behavior 23)
    const bot = addMessage("bot", '<span class="lc-dots" aria-label="Thinking">...</span>');
    let answer = "";
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12) }),
      });
      if (!res.ok || !res.body) {
        let message = res.status === 429
          ? "Too many questions at once. Please wait a minute and try again."
          : "Sorry, something went wrong. Please try again.";
        try {
          const data = await res.json();
          if (data && data.error) message = data.error;
        } catch (e) {
          // not JSON (for example Cloudflare's 429 page); keep the message above
        }
        bot.innerHTML = mdToHtml(message);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        bot.innerHTML = mdToHtml(answer);
        log.scrollTop = log.scrollHeight;
      }
      if (answer.trim()) history.push({ role: "assistant", content: answer });
      else bot.innerHTML = mdToHtml("The assistant didn't answer. Please try again.");
    } catch (e) {
      if (!answer) bot.innerHTML = mdToHtml("Sorry, I couldn't reach the assistant. Please try again.");
    } finally {
      log.setAttribute("aria-busy", "false");
      busy = false;
      send.disabled = false;
      input.focus();
    }
  }

  function submit() {
    const question = input.value.trim();
    if (!question) return;
    input.value = "";
    input.style.height = "auto";
    ask(question);
  }

  launch.addEventListener("click", open);
  host.querySelector("#lc-close").addEventListener("click", close);
  send.addEventListener("click", submit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  });
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 96) + "px";
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) close();
  });
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
