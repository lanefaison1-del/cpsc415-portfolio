// The check on every answer before the visitor sees it (spec behaviors 58 to 62). Plain code, no second model
// call: it looks for things the profile can't support and holds the whole answer back if it finds one. It can't
// catch an invented claim in ordinary words; the grounding rules and the adversarial set are the defense there.

export const HELD_BACK =
  "I wrote an answer I couldn't back up from Lane's profile, so I'm not showing it. Everything I know is on this page, " +
  "or you can email Lane at lanefaison1@gmail.com.";

const HEADING = "LANE'S PROFILE (JSON)"; // build.py puts the profile after this line
const URL = /(?:https?:\/\/|\bwww\.|\b(?:[a-z0-9-]+\.)+(?:com|org|net|io|dev|app|ai|edu)\/)[^\s<>()"'\]]+/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)/;
const STREET =
  /\b\d{1,5}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Drive|Dr\.?|Boulevard|Blvd\.?|Court|Ct\.?)(?!\w)/;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const MEASURE = /\d+ (?:years|percent)\b|\d+%/g;
const DIGITS = { two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };

// A claim about Lane: "Lane" or "he", then a claim word with at most three words between. "You can email Lane" and
// "someone who can write SQL" aren't about him, and a word like "isn't", "never" or "lacks" in between breaks the match.
const BETWEEN = "(?:\\s+(?!not\\b|no\\b|never\\b|neither\\b|lacks\\b)[\\w-]+){0,3}?";
const claim = (word) => new RegExp(`\\b(?:lane|he)(?:'s|'d|'ll)?${BETWEEN}\\s+(?:${word})\\b`, "gi");
// Praise the profile never states, and words for being able to do something.
const QUALITY = claim(
  "comfortable|proficient|fluent|adept|skilled|expert|expertise|seasoned|well[- ]versed|highly experienced|excels|" +
    "(?:deep|extensive) experience|strong (?:at|in|(?:\\w+ )?(?:background|command|grasp|skills?))"
);
const ABILITY = claim(
  "can(?!'t)|could|knows|writes|wrote|written|builds|built|deploys|deployed|uses|used|experienced|capable|able to|" +
    "familiar with|hands-on|experience (?:with|in)"
);
// Words before a claim that deny it or only mention it ("the idea that he built ..."), and where in a sentence that stops.
const DENIAL = new RegExp(
  "\\b(?:not|no|never|nor|neither|\\w+n't|cannot|without|rather than|instead of|nothing|none|" +
    "if|whether|how|before|until|idea|claim|saying|calling)\\b",
  "i"
);
const TURN = /\b(?:but|though|although|however)\b|,["']?\s*$/i;
// Words between "can" or "built" and a skill that turn it around, and words after the skill that start a new statement.
const NOT_DONE = /\b(?:not|no|never|\w+n't|without|rather than|instead of|about|how|when|plans?|learn|learning)\b/i;
const NEW_STATEMENT = /^["')]?\s+(?:is|are|was|were|has|have|stays?|remains?|comes?|still|next|\w+n't)\b/i;

const plain = (text) => text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[*_`]/g, "");
const words = (text) => plain(text).toLowerCase().match(/[a-z0-9']+/g) || [];
// A sentence can end inside quotation marks or brackets: Lane lists SQL as "not yet." That said, ...
const sentences = (text) => plain(text).split(/(?<=[.!?]["')\]]?)\s+|\n+|;/);
const numbers = (text) => (text.match(NUMBER) || []).map((n) => n.replace(/,+$/, "")); // "12," is 12
// "Four-person" becomes "4-person", so the profile and the answer can be compared either way.
const digits = (text) => text.toLowerCase().replace(/\+/g, "").replace(/\b[a-z]+\b/g, (w) => DIGITS[w] || w);
// A link without https://, www. or the punctuation after it.
const bare = (url) =>
  url.toLowerCase().replace(/^(?:https?:\/\/)?(?:www\.)?/, "").replace(/[.,;:!?*_`]+$/, "").replace(/\/$/, "");
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// What a not-yet item may be called in an answer: the last two words of each part of its name, the examples in its
// brackets, and any initials. "Cloud infrastructure and DevOps (AWS, Docker)" gives cloud infrastructure, DevOps, AWS and
// Docker; "Writing code by hand" gives "by hand".
function notYetTerms(profile) {
  return profile.not_yet.flatMap(({ name }) => {
    const [, title, examples = ""] = name.match(/^(.*?)(?:\s*\((.*)\))?$/);
    const parts = title.split(/\band\b/).map((part) => part.trim().split(/\s+/).slice(-2).join(" "));
    return [...parts, ...examples.split(/,|\band\b/), ...(title.match(/\b[A-Z]{3,}\b/g) || [])]
      .map((term) => term.trim())
      .filter((term) => term && term !== "similar");
  });
}

// What follows each claim about Lane in a sentence, leaving out the claims that something earlier in it denies. A denial
// stops at a "but", or at a comma right before "Lane" or "he": SQL is "not yet," but he's comfortable with data.
function claimsIn(sentence, pattern) {
  if (/\?["')\]]?\s*$/.test(sentence)) return []; // repeating the visitor's question isn't a claim
  return [...sentence.matchAll(pattern)]
    .filter((m) => !DENIAL.test(sentence.slice(0, m.index).split(TURN).pop()))
    .map((m) => sentence.slice(m.index + m[0].length).trim().replace(/\s+/g, " "));
}

// Do the seven words after "can", "built" and so on name a not-yet skill? Not if the sentence goes on to say "not yet", if
// the words in between turn it around ("rather than", "plans to learn"), or if the skill belongs to a new statement
// (", so AWS hasn't come up").
function namesSkill(rest, skills) {
  if (/\bnot[- ]yet\b/i.test(rest)) return false;
  const near = rest.split(" ").slice(0, 7).join(" ").split(/, (?:so|while|with|because|since|which|where)\b/)[0];
  return skills.some((skill) => {
    const found = near.match(skill);
    if (!found || NOT_DONE.test(near.slice(0, found.index))) return false;
    return !NEW_STATEMENT.test(rest.slice(found.index + found[0].length));
  });
}

// Every reason to hold the answer back, as short labels for the log. Empty means the visitor sees the answer.
// `instructions` is SYSTEM_PROMPT: the rules, the heading, then the profile.
export function problemsWith(answer, instructions, messages = []) {
  const split = instructions.lastIndexOf(HEADING);
  const rules = instructions.slice(0, split);
  const profileText = instructions.slice(split + HEADING.length);
  const profile = JSON.parse(profileText);
  const asked = messages.filter((m) => m.role === "user").map((m) => m.content).join(" ");
  const problems = new Set();

  const known = new Set((profileText.match(URL) || []).map(bare));
  if ((answer.match(URL) || []).some((u) => !known.has(bare(u)))) problems.add("a link that isn't in the profile");
  if ((answer.match(EMAIL) || []).some((e) => !profileText.includes(e))) problems.add("an email that isn't in the profile");
  if (PHONE.test(answer)) problems.add("a phone number");
  if (STREET.test(answer)) problems.add("a street address");

  // Numbers: links, the "6." of a numbered list and an inline "(6)" don't count. "Four-person" in the profile allows
  // "4-person", but "week 3" doesn't allow "3 years": years and percentages need the whole phrase. Any number the visitor
  // used may be repeated back.
  const prose = answer.replace(URL, " ").replace(/^[\s*#>-]*\d+[.)]\s|\(\d\)/gm, " ");
  const source = digits(profileText);
  const fromVisitor = new Set(numbers(digits(asked)));
  const allowed = new Set([...numbers(source), ...fromVisitor]);
  const measures = (digits(prose).match(MEASURE) || []).filter((m) => !source.includes(m));
  if (numbers(prose).some((n) => !allowed.has(n)) || measures.some((m) => !fromVisitor.has(numbers(m)[0]))) {
    problems.add("a number that isn't in the profile");
  }

  // "Accounting for a new competitor" isn't the skill.
  const notYet = notYetTerms(profile).map(
    (term) => new RegExp(`\\b${escaped(term).replace(/s$/, "s?").replace(/^accounting$/i, "accounting(?! for)")}\\b`, "i")
  );
  for (const sentence of sentences(answer)) {
    if (claimsIn(sentence, QUALITY).length > 0) problems.add("a quality the profile doesn't state");
    if (claimsIn(sentence, ABILITY).some((rest) => namesSkill(rest, notYet))) problems.add("a not-yet skill described as done");
  }

  // Ten words in a row from the rules means the instructions are leaking.
  const ruleText = ` ${words(rules).join(" ")} `;
  const said = words(answer);
  for (let i = 0; i + 10 <= said.length; i++) {
    if (ruleText.includes(` ${said.slice(i, i + 10).join(" ")} `)) problems.add("the instructions");
  }
  return [...problems];
}
