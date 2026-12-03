import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { generateQuestions } from "../src/features/dsa/predict/generateQuestions.js";
import { DSA_SAMPLES } from "../src/features/dsa/lab/samples.js";

function traceWithPython(code) {
  const pyScript = `
import json, importlib.util
spec = importlib.util.spec_from_file_location("t", "src/features/dsa/tracer/tracer.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(m.run_trace(${JSON.stringify(code)}))
`;
  const out = execFileSync("python", ["-c", pyScript], { encoding: "utf-8" });
  return JSON.parse(out).filter((s) => s.line !== 0);
}

// 1. Binary Search checks
const bs = DSA_SAMPLES.find((s) => s.id === "binary-search");
const bsSteps = traceWithPython(bs.code);
const bsFew = generateQuestions(bsSteps, bs.code, { level: "few" });
const bsAll = generateQuestions(bsSteps, bs.code, { level: "all" });

assert.ok(bsFew.length > 0 && bsFew.length <= 5, `expected <=5, got ${bsFew.length}`);

// First question about `mid` must have answer "2"
const firstMid = bsAll.find((q) => q.type === "value" && q.variable === "mid");
assert.ok(firstMid, "expected a question about mid");
assert.equal(firstMid.options[firstMid.answerIndex], "2", "first mid must be 2");

// Branch question at `if arr[mid] == target:` (line 5) must answer line 7 (`elif arr[mid] < target:`), not line 6
const firstIfBranch = bsAll.find(
  (q) => q.type === "branch" && bsSteps[q.atIndex].line === 5
);
assert.ok(firstIfBranch, "expected branch question on line 5");
assert.ok(
  firstIfBranch.options[firstIfBranch.answerIndex].startsWith("line 7:"),
  `expected line 7, got ${firstIfBranch.options[firstIfBranch.answerIndex]}`
);

// Verify EVERY generated question across Binary Search, Bubble Sort, and Fibonacci matches trace
for (const sampleId of ["binary-search", "bubble-sort", "fibonacci-naive"]) {
  const sample = DSA_SAMPLES.find((s) => s.id === sampleId);
  const steps = traceWithPython(sample.code);
  const questions = generateQuestions(steps, sample.code, { level: "all" });
  assert.ok(questions.length > 0, `expected questions for ${sampleId}`);

  for (const q of questions) {
    assert.ok(q.options.length >= 2 && q.options.length <= 4, `question ${q.id} options out of range: ${q.options.length}`);
    if (q.type === "value") {
      assert.equal(q.options.length, 4, `value question ${q.id} must have 4 options`);
    }
    const cur = steps[q.atIndex];
    const nxt = steps[q.atIndex + 1];
    if (q.type === "value") {
      assert.equal(q.options[q.answerIndex], String(nxt.vars[q.variable]));
      assert.ok(!Array.isArray(nxt.vars[q.variable]), "must never ask list as value question");
    } else {
      assert.ok(q.options[q.answerIndex].startsWith(`line ${nxt.line}:`));
    }
    assert.ok(cur && nxt);
  }
  console.log(`${sampleId}: verified ${questions.length} questions (all match trace)`);
}

console.log(`Binary Search few (${bsFew.length}):`, bsFew.map((q) => `${q.type}@${bsSteps[q.atIndex].line}`).join(", "));
console.log("All generateQuestions tests passed.");
