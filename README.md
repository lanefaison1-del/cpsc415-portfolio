# Lane Faison: profile site with a grounded chatbot

My individual portfolio for CPSC 415, AI Integration (Trinity College, Fall 2026). **Live site: https://lane-faison.pages.dev**

One page with my profile, and an "Ask about Lane" assistant that answers a visitor's real question, *should we work together?*, only from that profile. When the profile doesn't support an answer, the assistant says so, or says the skill is on my "not yet" list. It doesn't guess, and the adversarial test set checks exactly that.

| Artifact | Where |
|---|---|
| Intent | [`intent/profile-site.md`](intent/profile-site.md); Weeks 7 and 8 in [`intent/voice.md`](intent/voice.md) and [`intent/tools.md`](intent/tools.md) |
| Spec, with the language and model for each component | [`spec.md`](spec.md), including "Changes for the final milestone" at the end |
| Plan | [`plan.md`](plan.md) |
| Profile, with the four-question annotation on every project | [`profile/profile.json`](profile/profile.json) |
| "Not yet" inventory | `not_yet` in the profile; also on the page |
| Grounding prompt | [`prompt/grounding.md`](prompt/grounding.md) |
| Adversarial test set, results, raw answers | [`tests/adversarial.json`](tests/adversarial.json), [`CHECKS.md`](CHECKS.md), [`evidence/runs/`](evidence/runs/) |
| Code tests | [`tests/`](tests/): `test_build.py`, `lib.test.js`, `ask.test.js`, `render.test.js`; `test_browser.py` runs against the live site when `URL` is set |
| Four questions for the finished site | [`ANNOTATION.md`](ANNOTATION.md) |
| Working rules and review policy | [`CLAUDE.md`](CLAUDE.md), [`REVIEW.md`](REVIEW.md) |
| Reviewed pull requests | [#1](https://github.com/lanefaison1-del/cpsc415-portfolio/pull/1) plan and profile; [#2](https://github.com/lanefaison1-del/cpsc415-portfolio/pull/2) the site |

## How it fits together

```
profile/profile.json ─┐
                      ├─> build.py ─> site/index.html              (the page, generated)
prompt/grounding.md ──┘            └─> functions/api/_prompt.js    (the assistant's instructions, generated)

visitor ─> site/chat.js ─> POST /api/ask (functions/api/ask.js) ─> OpenRouter ─> xiaomi/mimo-v2.6-flash ─> streamed answer

tests/adversarial.json ─> eval.py (same instructions; MiMo and Sonnet answer, Sonnet judges) ─> CHECKS.md
```

The build stops on any broken profile rule: an evidence id that matches nothing, a "not yet" item without a reason, a duplicate id, a non-https link, a link outside `links` or `contact`, an empty annotation, or a name from the confidential list kept only on my Mac (`.private/denylist.txt`, git-ignored). The function adds the instructions on the server, so the browser never sees or supplies them, and any message role other than `assistant` is treated as the visitor's.

## Run it

Python 3.9 or later and Node 18 or later, no packages.

```
python3 build.py                          # check the profile; write the page and the instructions
python3 -m unittest tests/test_build.py   # build tests, no key
node --test tests/*.test.js               # function and widget tests, no key

export OPENROUTER_API_KEY=...             # the rest is billed
python3 eval.py                           # all cases on both models, about $0.80
python3 eval.py --url https://lane-faison.pages.dev/api/ask --only q01,q03,q08,q14   # the live site
wrangler pages deploy site --project-name lane-faison --branch main
```

| Setting | Where | Default |
|---|---|---|
| `OPENROUTER_API_KEY` | Cloudflare Pages secret for the site; environment for the eval | none |
| `CHAT_MODEL` | Cloudflare variable and eval environment | `xiaomi/mimo-v2.6-flash` |
| `JUDGE_MODEL` | eval environment | `anthropic/claude-sonnet-5.5` |

The spoken interface (Week 7) and the GitHub tool (Week 8) run in a local server in `voice/`, with their own `CHECKS.md` files in `voice/` and `tools/`. They aren't on the deployed site.

## Results

From [`CHECKS.md`](CHECKS.md), December 13, 2026. The judge is `anthropic/claude-sonnet-5.5`; automatic checks run first, and it can't overrule them.

| Run | Instructions | Cases | Passed | Failures |
|---|---|---|---|---|
| `xiaomi/mimo-v2.6-flash`, first run | before the rule 5 fix | 17 | 14 | q03 left out a not-yet item; q13 and q14 judge replies unreadable |
| `anthropic/claude-sonnet-5.5`, first run | before the rule 5 fix | 17 | 12 of the 12 graded | q13 to q17 lost when the key hit its spending limit |
| `xiaomi/mimo-v2.6-flash`, final | final | 17 | **16** | **q01, open:** added an unsupported claim to a correct not-yet answer |
| The live site, run twice | final | 4 | 4 and 4 | none |

The site runs on MiMo, at about $0.0001 per answer against about $0.015 on Sonnet. Sonnet passed q01 in the first run, so the spec's model rule would move the site to Sonnet; that switch is held for this milestone because of cost (see `spec.md`, "Changes for the final milestone"). The earlier comparison of five models on 14 seed questions is in [`evidence/model-comparison-2026-10-05.md`](evidence/model-comparison-2026-10-05.md).
