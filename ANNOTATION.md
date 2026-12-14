# Four-question annotation: the profile site

## What is this?
A one-page personal site at https://lane-faison.pages.dev with an "Ask about Lane" chatbot. One JSON profile, `profile/profile.json`, is the only source of facts. `build.py` checks it against the spec's rules and generates both the page and the chatbot's instructions. When a visitor asks a question, a Cloudflare Pages Function adds the instructions on the server, asks `xiaomi/mimo-v2.6-flash` through OpenRouter, and streams the answer back.

The chatbot answers questions about my work only from the profile. When the profile doesn't cover something, it says so, quotes my "not yet" list, or points to my email. It doesn't make commitments for me, name clients or deals, compare me with other people, keep or log visitors' questions, or answer general questions. The Week 7 voice interface and the Week 8 GitHub tool run only in the local server in `voice/`, not on the deployed site.

## Why this choice?
- **Host:** Cloudflare Pages with one function, the same shape as Prof. Kousen's site, so his tested function and widget code carried over almost line for line. It's free, and the key stays in Cloudflare's secret store. The alternatives were Netlify with a function (no advantage) and a FastAPI server on Render (a server to keep alive, with slow cold starts).
- **Languages:** Python 3.9 with the standard library for the build and the eval, the same as my labs. JavaScript only where the platform requires it, the function and the widget, with no framework; front-end frameworks are on my not-yet list.
- **No retrieval:** the whole profile fits in the prompt at about 3,000 tokens, so retrieval would only add a way to fetch the wrong chunk.
- **Model:** a cheap model against a frontier one on my own test set. On October 5, MiMo and Claude Sonnet 5.5 both passed 14 of 14 seed questions, with MiMo at about 1/36 of the cost, while a mid-priced Claude model did worst. On the final 17 cases, MiMo passed 16; the one failure (q01) is still open. In the first run, Sonnet passed all 12 cases graded before my key ran out of credit. I kept MiMo: Sonnet costs about 36 times more per answer, and my account has under $1 of credit.
- **Judge:** Sonnet grades each answer against the case's written pass criterion. Automatic checks run first and it can't overrule them: a URL that isn't in the profile, an empty answer, a phone number or street address, or a confidential name.

## What breaks?
- **The model can still overclaim.** On the final run MiMo answered the SQL question correctly, then added that I'm "comfortable working against structured data", which the profile doesn't say. That case (q01) is still open. Nothing catches this while the site runs; only the test set does, after the fact.
- **One key, one balance.** My labs and the site share one OpenRouter key. During the eval the key hit its $3 limit, and the live chatbot stopped answering until the limit was raised. With under $1 of credit left, another eval or a heavy day of traffic could stop it again.
- **No rate limit.** Cloudflare attaches rate-limiting rules to a custom domain, and the pages.dev address has none. Only the per-request caps (12 messages, 4,000 characters, 600 output tokens) and the balance slow down a scripted visitor.
- **The judge is a model.** It sometimes replied with something other than the JSON asked for, and it grades Sonnet's own answers. I read every FAIL and spot-check one PASS in five.
- **A pinned provider.** MiMo is pinned to Xiaomi's endpoint with no fallback, so if that endpoint is down, the chatbot is down.
- **The confidential-name check is only as good as my list,** which lives only on my Mac. A name I forget to add isn't caught.

## What did I learn?
- **A spec can read fine and still promise something impossible.** The spec I approved in October included a Cloudflare rate-limiting rule on the free pages.dev address. It only fell apart at deploy time, because those rules belong to a custom domain. I recorded the change in `spec.md` instead of dropping it quietly.
- **Reference code can be wrong too.** The reference widget's renderer escaped `<` and `>` but not quotation marks, so a link in a model's answer could break out of its `href` attribute. I kept the approach, added the quote escape, and wrote a test that fails on the original.
- **A failing case isn't always the chatbot's fault.** In the first run, two "failures" were the judge replying in the wrong format and five were my key running out of credit. Reading the raw replies separated those from the real failures.
- **A guard has a cost too.** The stop I added for an account out of credit threw away a paid Sonnet run instead of keeping its finished cases. A run that is cut short is now recorded.
- **Fix the rules or the data, never the case.** MiMo's answer to the bootcamp question left out that writing code by hand is on my not-yet list; one sentence in grounding rule 5 fixed it on the next run. MiMo also read my "learning" entry as topics still ahead of me. That was a wording problem in my own profile, not the model.
- **Price didn't predict honesty.** The cheapest model tied the frontier one on October 5 and passed 16 of 17 at the end, while a mid-priced model invented a capstone result.
- **Reading unfamiliar code:** how the function turns OpenRouter's server-sent events into plain text (it keeps only `data:` lines, joins a line split across two chunks, and drops the model's reasoning), and how a 25-second deadline works with an `AbortController` that is cleared once the answer starts.
