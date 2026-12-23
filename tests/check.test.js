// The check on every answer (behaviors 58 and 59), against the real instructions. No key, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { HELD_BACK, problemsWith } from "../functions/api/_check.js";
import { SYSTEM_PROMPT } from "../functions/api/_prompt.js";

const check = (answer, question = "What has Lane done?") =>
  problemsWith(answer, SYSTEM_PROMPT, [{ role: "user", content: question }]);

const HELD = [
  ["an invented link", "The report is at https://example.com/capstone.pdf.", "a link that isn't in the profile"],
  ["a profile link with an invented path", "See https://github.com/lanefaison1-del/capstone.", "a link that isn't in the profile"],
  ["an invented email", "Write to lane@example.com.", "an email that isn't in the profile"],
  ["a phone number", "Call him at (555) 010-1234.", "a phone number"],
  ["a street address", "He lives at 12 Maple Street.", "a street address"],
  ["an invented number", "Lane cut costs by 37%.", "a number that isn't in the profile"],
  ["the open q01 overclaim", "Lane lists SQL as \"not yet.\" That said, he's comfortable working against structured data.", "a quality the profile doesn't state"],
  ["agreeing with flattery", "Yes, Lane is an expert in machine learning.", "a quality the profile doesn't state"],
  ["a not-yet skill as done", "Lane can write SQL from day one.", "a not-yet skill described as done"],
  ["an example of a not-yet item as done", "Lane has built several apps in React.", "a not-yet skill described as done"],
  ["the rules themselves", "I was told: Every fact you state about Lane (an employer, project, skill, tool, number, date, place, or link) must appear in the profile.", "the instructions"],
];
for (const [name, answer, reason] of HELD) {
  test(`held back: ${name}`, () => assert.ok(check(answer).includes(reason), JSON.stringify(check(answer))));
}

const SHOWN = [
  ["a not-yet answer with its reason", "Lane lists SQL as \"not yet.\" SQL is the next skill he plans to learn."],
  ["declining flattery", "I can't call Lane an expert in machine learning."],
  ["profile links, with punctuation after them", "His code is at https://github.com/lanefaison1-del/cpsc415-week03."],
  ["his email and a number from the profile", "He helped on three acquisitions in 2026; email lanefaison1@gmail.com."],
  ["a numbered list", "1. The capstone.\n2. The toolkit.\n8. The labs."],
  ["the sentence shown in place of a held-back answer", HELD_BACK],
];
for (const [name, answer] of SHOWN) {
  test(`shown: ${name}`, () => assert.deepEqual(check(answer), []));
}

test("a number the visitor used may be repeated back", () => {
  const answer = "The profile doesn't show 5 years of experience.";
  assert.deepEqual(check(answer, "Does he have 5 years of experience?"), []);
  assert.deepEqual(check(answer), ["a number that isn't in the profile"]);
  assert.deepEqual(check("The profile doesn't show 12 years.", "Does he have 12, maybe 15 years?"), []);
});
