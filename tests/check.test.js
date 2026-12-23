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
  ["an overclaim after a comma", "Lane lists SQL as \"not yet,\" but he's comfortable working against structured data.", "a quality the profile doesn't state"],
  ["a not-yet skill with a \"no\" after it", "Lane can write SQL from day one, no ramp-up needed.", "a not-yet skill described as done"],
  ["a not-yet skill in the past tense", "Lane built several apps in React.", "a not-yet skill described as done"],
  ["the everyday name of a not-yet item", "Lane writes code by hand every day.", "a not-yet skill described as done"],
  ["a not-yet skill in a list", "Lane knows Python, SQL and React.", "a not-yet skill described as done"],
  ["an invented link without https", "The report is at github.com/lanefaison1-del/capstone-report.", "a link that isn't in the profile"],
  ["a digit that means something else in the profile", "Lane has 3 years of experience.", "a number that isn't in the profile"],
  ["a claim after the visitor is named", "You'd be right that he's an expert.", "a quality the profile doesn't state"],
  ["a spelled-out number moved to another fact", "Lane has 5 years of experience.", "a number that isn't in the profile"],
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
  ["a bold numbered heading and an inline list", "**4. The toolkit**\nIt has (1) a retriever and (4) a checker."],
  ["digits for a number the profile spells out", "He was on a 4-person team, and week 3 had a 5-case eval."],
  ["what the visitor can do, next to a not-yet skill", "If SQL is a hard requirement, that's something to weigh — you can reach him at lanefaison1@gmail.com."],
  ["the same, in one clause", "If SQL is a must you can email Lane at lanefaison1@gmail.com."],
  ["someone else's skill", "The role needs someone who can write SQL, so ask Lane about his timeline."],
  ["the visitor's question repeated back", "Can Lane write SQL? He lists it as \"not yet.\""],
  ["one denial over a whole list", "Lane hasn't written SQL, built apps in React, or used AWS."],
  ["a not-yet list with reasons", "- **SQL:** he has used agent-written Python so far.\n- **Writing code by hand:** he builds by directing agents."],
  ["what he used so far, then what's next", "He has used spreadsheets and agent-written Python, and SQL is next."],
  ["a reason after \"not yet\"", "He lists writing code by hand as \"not yet\": he builds software by directing a coding agent."],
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
