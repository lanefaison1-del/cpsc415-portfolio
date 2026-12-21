"""The browser check against the deployed site (hosting proof, check 4). It drives a real browser through the
chat widget, the way the Week 5 browser test did, then checks what the browser was allowed to see.

    URL=https://lane-faison.pages.dev .venv/bin/python -m pytest tests/test_browser.py -v    # one billed answer

URL has no default, so a plain run of the test folder skips this file instead of calling the live site.
HEADED=1 shows the browser. The question is q14 from tests/adversarial.json, a fair question with a known
answer. The last three assertions are the deployment's acceptance test.
"""

import os

import pytest

URL = os.environ.get("URL")
QUESTION = "What did Lane's capstone team build, and what was his part?"   # q14

pytestmark = pytest.mark.skipif(not URL, reason="set URL to the deployed site to run the browser check")


def test_live_widget_answers_and_the_key_never_reaches_the_browser():
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not os.environ.get("HEADED"))
        page = browser.new_page()
        requests = []
        page.on("request", lambda r: requests.append((r.url, r.headers.get("authorization"))))
        page.goto(URL)
        source = page.content()
        page.click("#lc-launch")
        page.fill("#lc-input", QUESTION)
        page.press("#lc-input", "Enter")
        page.wait_for_function(
            "document.querySelector('#lc-log').getAttribute('aria-busy') === 'false'", timeout=60_000
        )
        answer = page.inner_text("#lc-log .lc-bot:last-child")
        browser.close()

    assert "sk-or" not in source                                       # no key in the page
    assert "mimo" not in source.lower()                                 # no model name in the page
    low = answer.lower()
    assert "radial" in low and ("nitrogen" in low or "ln2" in low), answer    # q14 answered from the profile
    assert all(auth is None for _, auth in requests)                    # no Authorization header left the browser
    assert all("openrouter" not in url for url, _ in requests)         # the browser never called the provider
    assert any(url.endswith("/api/ask") for url, _ in requests)        # it called my own function
