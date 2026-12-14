# Project conventions

## What this repository is
My individual portfolio for CPSC 415 (Trinity College, Fall 2026): a one-page personal website with a chatbot that answers a visitor's real question, "should we work together?", only from a profile I wrote, and says "not in the profile" or "not yet" instead of guessing. The intent is in [`intent/profile-site.md`](intent/profile-site.md) and the design in [`spec.md`](spec.md).

## Commands
```
# build:  python3 build.py                     (checks the profile; writes site/index.html and functions/api/_prompt.js)
# test:   python3 -m unittest tests/test_build.py && node --test tests/*.test.js   (no key needed)
#         .venv/bin/python -m pytest voice/tests tools/tests                     (Weeks 7-8, no key needed)
# eval:   python3 eval.py                      (both models; needs OPENROUTER_API_KEY; about $0.70 a run)
#         python3 eval.py --url https://lane-faison.pages.dev/api/ask           (the live site)
# site:   wrangler pages dev site              (the page and /api/ask at http://localhost:8788)
# deploy: wrangler pages deploy site --project-name lane-faison --branch main
# voice:  cd voice && ../.venv/bin/python server.py   (Weeks 7-8 local server at http://localhost:8000)
# lint:   .venv/bin/ruff check .
```

## Conventions
- The profile is the single source of truth for everything the site and the chatbot say about me. Only confirmed facts go in. Shipped work goes in `experience` or `projects`; work in progress goes in `learning`; skills I've deliberately skipped go in `not_yet`.
- Every project carries the four-question annotation: what is this, why this choice, what breaks, what I learned. The draft may leave fields empty until November 2; after that, every field is filled.
- Never put client names, deal names, or confidential client work anywhere in the repository: not in the profile, commit messages, or test cases. Post-graduation plans also stay out for now.
- Contact on the site is lanefaison1@gmail.com and LinkedIn. Never a phone number, home address, birth date, or GPA.
- Local scripts (build, eval) are Python, standard library, compatible with Python 3.9. JavaScript only where the platform requires it: the Cloudflare Pages Function and the browser chat widget, with no framework. The language and model for each component are recorded in `spec.md` with alternatives named.
- Test cases use fictional company names, never real ones.
- Model calls go through OpenRouter. The key comes from the environment locally and from the host's secret store when deployed, never from code or the repository.
- File names are lowercase with hyphens or underscores.
- `voice/` runs on Python 3.11 in `.venv`, because the `openrouter` SDK needs 3.10 or later. `build.py` and `eval.py` stay on the Python 3.9 standard-library rule.

## Working rules
- Milestone 1 (tag `intent-spec`, October 5) went straight to `main`. From milestone 2 on, every change is one feature on its own branch, merged through a pull request reviewed against `REVIEW.md`. Never commit to `main` directly, except the Week 7 lab below, which the course assigns to `main`.
- Ensure all commits are authored by Lane Faison.
- Course requirement: intent and spec come before code, and `plan.md` is approved before implementation starts.
- Graded course rule: one feature per branch and pull request after the first commit. The order of the branches is in `plan.md`.
- Never commit `.env` or `.claude/settings.local.json`.
- Week 7: the spoken interface lives in voice/. Stages assigned: intent, spec,
  plan, tests. Commit to main.
- Transcription and speech calls are billed. One transcription per clip, one
  speech call per answer, never a model call inside a loop of tests. Fixture
  clips are WAV; expected.json is written by a person before the model hears it.
- The spoken answer is the chatbot's answer: the refuse-to-fabricate rule
  applies to what is said aloud exactly as to what is typed.
- Week 8: the chatbot's tools live in tools/. Stages assigned: intent, spec,
  plan, tests. Commit to main.
- The model never runs anything. Every tool request is validated and run (or
  refused) by our code; every problem goes back to the model as a result, not
  an exception. Tools with side effects are never run on the model's request
  alone. The loop has a step cap.
- No model call inside a test that runs without a key; the billed eval is
  separate and skipped when OPENROUTER_API_KEY is unset.

## Common mistakes
Previous bugs to avoid. Add to this list as they happen.
- A Cloudflare rate-limiting rule belongs to a custom domain; the pages.dev address can't have one.
- The reference widget's escape step left quotation marks alone, so a link in an answer could break out of its
  href. `esc()` escapes quotes; `tests/render.test.js` covers it.
- `site/index.html` and `functions/api/_prompt.js` are generated. Edit the profile or the grounding rules, then run
  `python3 build.py`; a build test fails if a generated file is stale.
