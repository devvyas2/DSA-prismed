import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { buildEvidence, getTemplateHint } from "../src/features/dsa/hints/buildEvidence.js";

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

const buggyCode = `def binary_search(arr, target):
    lo, hi = 0, len(arr)
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

result = binary_search([1, 3, 5, 7, 9, 11], 100)
`;

const steps = traceWithPython(buggyCode);
const ev = buildEvidence({ steps, sourceCode: buggyCode });

assert.equal(ev.kind, "error");
assert.equal(ev.errorType, "IndexError");

const factsJoined = ev.facts.join(" ");
assert.ok(factsJoined.includes("hi = 6"), `expected hi = 6 in facts: ${factsJoined}`);
assert.ok(factsJoined.includes("0-5"), `expected 0-5 in facts: ${factsJoined}`);

const lvl3 = getTemplateHint(ev, 3);
assert.ok(lvl3.includes("hi = len(arr) - 1"), `expected hi = len(arr) - 1 in level 3: ${lvl3}`);

console.log("Evidence kind:", ev.kind, "stepIndex:", ev.stepIndex, "line:", ev.line);
console.log("Facts:", ev.facts);
console.log("Level 1:", getTemplateHint(ev, 1));
console.log("Level 2:", getTemplateHint(ev, 2));
console.log("Level 3:", lvl3);
console.log("All buildEvidence tests passed.");
