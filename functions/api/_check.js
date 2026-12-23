// The check on every answer before the visitor sees it (spec behaviors 58 to 62). Plain code, no second model
// call: it looks for things the profile can't support and holds the whole answer back if it finds one. It can't
// catch an invented claim in ordinary words; the grounding rules and the adversarial set are the defense there.

export const HELD_BACK =
  "I wrote an answer I couldn't back up from Lane's profile, so I'm not showing it. Everything I know is on this page, " +
  "or you can email Lane at lanefaison1@gmail.com.";

const HEADING = "LANE'S PROFILE (JSON)"; // build.py puts the profile after this line
const URL = /https?:\/\/[^\s<>()"'\]]+/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE = /(?<!\d)(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}(?!\d)/;
const STREET =
  /\b\d{1,5}\s+(?:[A-Z][a-z]+\s+){1,3}(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Drive|Dr\.?|Boulevard|Blvd\.?|Court|Ct\.?)(?!\w)/;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

// Praise the profile never states, and words for being able to do something.
const QUALITY =
  /\b(?:comfortable|proficient|fluent|adept|skilled|expert|expertise|seasoned|well[- ]versed|highly experienced|strong (?:background|command|grasp|skills?))\b/i;
const ABILITY =
  /\b(?:can|could|knows|writes|builds|uses|used|has written|has built|experienced|capable|able to|familiar with|hands-on|experience (?:with|in))\b/i;
const DENIAL =
  /\b(?:not|no|never|nor|neither|isn't|doesn't|don't|hasn't|haven't|can't|cannot|won't|wouldn't|without|rather than|instead of|yet to|gap|nothing)\b/i;

const plain = (text) => text.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[*_`]/g, "");
const words = (text) => plain(text).toLowerCase().match(/[a-z0-9']+/g) || [];
// A sentence can end inside quotation marks or brackets: Lane lists SQL as "not yet." That said, ...
const sentences = (text) => plain(text).split(/(?<=[.!?]["')\]]?)\s+|\n+/);
const numbers = (text) => (text.match(NUMBER) || []).map((n) => n.replace(/,+$/, "")); // "12," is 12
const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// What a not-yet item may be called in an answer: its name, the examples in its brackets, and any initials in it.
// "Cloud infrastructure and DevOps (AWS, Docker)" gives the name, AWS and Docker.
function notYetTerms(profile) {
  return profile.not_yet.flatMap(({ name }) => {
    const [, title, examples = ""] = name.match(/^(.*?)(?:\s*\((.*)\))?$/);
    return [title, ...examples.split(/,|\band\b/), ...(title.match(/\b[A-Z]{3,}\b/g) || [])]
      .map((term) => term.trim())
      .filter((term) => term && term !== "similar");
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

  const known = new Set((profileText.match(URL) || []).map((u) => u.replace(/\/$/, "")));
  const links = (answer.match(URL) || []).map((u) => u.replace(/[.,;:!?*_`]+$/, "").replace(/\/$/, ""));
  if (links.some((u) => !known.has(u))) problems.add("a link that isn't in the profile");
  if ((answer.match(EMAIL) || []).some((e) => !profileText.includes(e))) problems.add("an email that isn't in the profile");
  if (PHONE.test(answer)) problems.add("a phone number");
  if (STREET.test(answer)) problems.add("a street address");

  // Numbers: links and the "1." of a numbered list don't count.
  const prose = answer.replace(URL, " ").replace(/^\s*\d+[.)]\s/gm, " ");
  const allowed = new Set(numbers(profileText + " " + asked));
  if (numbers(prose).some((n) => !allowed.has(n))) problems.add("a number that isn't in the profile");

  const notYet = notYetTerms(profile).map((term) => new RegExp(`\\b${escaped(term)}\\b`, "i"));
  for (const sentence of sentences(answer)) {
    if (DENIAL.test(sentence)) continue;
    if (QUALITY.test(sentence)) problems.add("a quality the profile doesn't state");
    if (ABILITY.test(sentence) && notYet.some((name) => name.test(sentence))) problems.add("a not-yet skill described as done");
  }

  // Ten words in a row from the rules means the instructions are leaking.
  const ruleText = ` ${words(rules).join(" ")} `;
  const said = words(answer);
  for (let i = 0; i + 10 <= said.length; i++) {
    if (ruleText.includes(` ${said.slice(i, i + 10).join(" ")} `)) problems.add("the instructions");
  }
  return [...problems];
}
