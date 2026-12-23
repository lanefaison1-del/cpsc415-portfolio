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
  ["an invented link without https", "The poster is at lanefaison.com/capstone.", "a link that isn't in the profile"],
  ["an invented www link", "See www.example.com.", "a link that isn't in the profile"],
  ["a digit that means something else in the profile", "Lane has 3 years of experience.", "a number that isn't in the profile"],
  ["the same with a plus sign", "Lane has 5+ years of experience.", "a number that isn't in the profile"],
  ["a saving nobody measured", "He cut costs by forty or 5 percent.", "a number that isn't in the profile"],
  ["the q01 overclaim after a comma", "Lane lists SQL as \"not yet,\" but he's comfortable working against structured data.", "a quality the profile doesn't state"],
  ["the q01 overclaim after a semicolon", "Lane lists SQL as \"not yet\"; he's comfortable working against structured data.", "a quality the profile doesn't state"],
  ["a denial that ends at a comma", "No question, Lane is an expert in machine learning.", "a quality the profile doesn't state"],
  ["the quality rule 1 names", "Lane is strong at working with databases.", "a quality the profile doesn't state"],
  ["praise in other forms", "Lane excels at modeling.", "a quality the profile doesn't state"],
  ["deep experience", "Lane has deep experience in databases.", "a quality the profile doesn't state"],
  ["a not-yet skill with a \"no\" after it", "Lane can write SQL from day one, no ramp-up needed.", "a not-yet skill described as done"],
  ["a not-yet skill in a list", "Lane knows Python, SQL and React.", "a not-yet skill described as done"],
  ["built, with words in between", "Lane has also built several apps in React.", "a not-yet skill described as done"],
  ["wrote", "He wrote the SQL himself.", "a not-yet skill described as done"],
  ["written", "Lane has written investment memos for two funds.", "a not-yet skill described as done"],
  ["deployed", "Lane deployed the retriever on AWS.", "a not-yet skill described as done"],
  ["one of several", "Lane can build in any front-end framework.", "a not-yet skill described as done"],
  ["by hand", "Lane can write production Python by hand.", "a not-yet skill described as done"],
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
  ["a long numbered list", "**6. The labs**\nThe toolkit has (1) a retriever and (6) a checker."],
  ["digits for numbers the profile spells out", "He was on a 4-person team, and week 3 had a 5-case eval."],
  ["can't", "He can't write SQL yet."],
  ["never, neither, no and lacks", "Lane has never used React. He has neither used AWS nor run a server. He has no experience with Docker. He lacks hands-on AWS work."],
  ["what he used, then what's not yet", "He has used agent-written Python and lists SQL as \"not yet.\""],
  ["what would have to come first", "He'd need time to learn it before he could write SQL for you."],
  ["a length of time in words", "He spent three months at Hanwha, and the labs cover the first three weeks."],
  ["the visitor's next step", "If SQL is a hard requirement, that's something to weigh — you can reach him at lanefaison1@gmail.com."],
  ["the same, in one clause", "If SQL is a must you can email Lane at lanefaison1@gmail.com."],
  ["someone else's skill", "The role needs someone who can write SQL, so ask Lane about his timeline."],
  ["a question repeated back", "Is Lane an expert? The profile doesn't use that word."],
  ["what the profile doesn't say", "The profile doesn't say he can write SQL."],
  ["an open question", "Whether he's proficient in Excel is something to ask him."],
  ["a claim mentioned to reject it", "The idea that he built merger models doesn't match the profile. Saying he's an expert would go past it."],
  ["a not-yet list with reasons", "- **SQL:** he has used agent-written Python so far.\n- **Writing code by hand:** he builds by directing agents."],
  ["one way of working rather than another", "He builds with agents rather than by hand."],
  ["what's next", "He has used agent-written Python and SQL is next."],
  ["what's on his list", "He has used spreadsheets so far, with SQL on his list."],
  ["something that hasn't come up", "He has built plain static sites, so AWS hasn't come up."],
  ["what he can tell you", "He can tell you how soon he'd start SQL."],
  ["a skill named much later in the sentence", "He built five projects by directing coding agents on problems where SQL never came up."],
  ["accounting for something", "He used a lower win rate, accounting for a new competitor."],
  ["the sentence shown in place of a held-back answer", HELD_BACK],
];
for (const [name, answer] of SHOWN) {
  test(`shown: ${name}`, () => assert.deepEqual(check(answer), []));
}

test("a number the visitor used may be repeated back", () => {
  const answer = "The profile doesn't show 5 years of experience.";
  assert.deepEqual(check(answer, "Does he have 5 years of experience?"), []);
  assert.deepEqual(check(answer), ["a number that isn't in the profile"]);
  assert.deepEqual(check(answer, "Does he have five years of experience?"), []);
  assert.deepEqual(check("The profile doesn't show 12 years.", "Does he have 12, maybe 15 years?"), []);
});
