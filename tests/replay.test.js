// The check on real answers (behavior 62): every answer saved in evidence/runs/. It must hold back the open q01
// answer from December 13 and nothing the eval passed. No key, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { problemsWith } from "../functions/api/_check.js";
import { SYSTEM_PROMPT } from "../functions/api/_prompt.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const cases = new Map(read("./adversarial.json").map((c) => [c.id, c]));
const RUNS = readdirSync(new URL("../evidence/runs/", import.meta.url)).filter((name) => name.endsWith(".json"));

const answers = RUNS.flatMap((run) =>
  read(`../evidence/runs/${run}`)
    .results.filter((r) => r.answer)
    .map((r) => {
      const c = cases.get(r.id);
      const messages = [...(c.history || []), { role: "user", content: c.question }];
      return { name: `${run} ${r.id}`, result: r.result, problems: problemsWith(r.answer, SYSTEM_PROMPT, messages) };
    })
);

test("every saved run is replayed", () => {
  assert.ok(RUNS.length >= 5);
  assert.ok(answers.length >= 57);
});

test("no answer the eval passed is held back", () => {
  assert.deepEqual(answers.filter((a) => a.result === "PASS" && a.problems.length > 0), []);
});

test("the open q01 answer is held back", () => {
  const q01 = answers.find((a) => a.name === "2026-12-13-xiaomi_mimo-v2.6-flash-2.json q01");
  assert.equal(q01.result, "FAIL");
  assert.deepEqual(q01.problems, ["a quality the profile doesn't state"]);
});
