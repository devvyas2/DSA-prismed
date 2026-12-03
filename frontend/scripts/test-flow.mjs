import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { buildFlowMermaid } from "../src/features/dsa/notes/buildFlowMermaid.js";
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

const bs = DSA_SAMPLES.find((s) => s.id === "binary-search");
const steps = traceWithPython(bs.code);
const mermaid = buildFlowMermaid(steps, bs.code);

assert.ok(mermaid.startsWith("flowchart TD"));
// Diamond for line 3 (while)
assert.ok(/L3\{"L3: while lo <= hi:"\}/.test(mermaid), "expected diamond for line 3");
// Back edge into L3 and edge counts on repeated transitions
assert.ok(/\bL\d+\s*-->\s*L3\b/.test(mermaid), "expected back edge into L3");
assert.ok(/-->\|x\d+\|/.test(mermaid), "expected edge count label on repeated transition");
// No unescaped quotes inside labels (each quoted label has only outer "")
for (const line of mermaid.split("\n")) {
  const quotes = (line.match(/"/g) || []).length;
  assert.ok(quotes === 0 || quotes === 2, `unexpected quotes in line: ${line}`);
}

console.log(mermaid);
console.log("All buildFlowMermaid tests passed.");
