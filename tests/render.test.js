// Widget renderer tests: HTML in model output is escaped before any markdown renders (behavior 24).
// Ported from Prof. Kousen's markdown tests, plus the quote case his renderer missed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { esc, inline, mdToHtml } from "../site/chat.js";

test("esc escapes HTML special characters, quotes included", () => {
  assert.equal(esc("<script>alert(1)</script>"), "&lt;script&gt;alert(1)&lt;/script&gt;");
  assert.equal(esc('a & "b"'), "a &amp; &quot;b&quot;");
});

test("injected HTML is neutralized before any formatting", () => {
  const out = inline('<img src=x onerror="alert(1)">');
  assert.ok(!out.includes("<img"));
  assert.ok(out.includes("&lt;img"));
});

test("a quote inside a link can't break out of the href", () => {
  const out = inline('[x](https://a.example/"onmouseover="alert(1))');
  assert.ok(!out.includes('"onmouseover'));
});

test("a javascript: link is not turned into a link", () => {
  assert.ok(!inline("[click](javascript:alert(1))").includes("<a href"));
});

test("HTML stays escaped inside list items", () => {
  assert.ok(mdToHtml("- <b>x</b>").includes("&lt;b&gt;x&lt;/b&gt;"));
});

test("bold, code, https links and emails render", () => {
  assert.ok(inline("**hi**").includes("<strong>hi</strong>"));
  assert.ok(inline("`x`").includes("<code>x</code>"));
  const link = inline("[LinkedIn](https://www.linkedin.com/in/lane-faison/)");
  assert.ok(link.includes('<a href="https://www.linkedin.com/in/lane-faison/"'));
  assert.ok(link.includes('rel="noopener noreferrer"'));
  assert.ok(inline("lanefaison1@gmail.com").includes('<a href="mailto:lanefaison1@gmail.com">'));
});

test("lists and paragraphs", () => {
  assert.equal(mdToHtml("- one\n- two"), "<ul><li>one</li><li>two</li></ul>");
  assert.equal(mdToHtml("hello\n\nworld"), "<p>hello</p><p>world</p>");
});
