import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { buildDryRunTable } from "../src/features/dsa/dryrun/buildDryRunTable.js";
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

// 1. Binary Search iteration mode: 3 iteration rows + 1 end row with return 3
const bs = DSA_SAMPLES.find((s) => s.id === "binary-search");
const bsSteps = traceWithPython(bs.code);
const bsTable = buildDryRunTable(bsSteps, bs.code, { mode: "iteration" });

assert.equal(bsTable.anchorLine, 3);
assert.equal(bsTable.rows.length, 4, `expected 4 rows (3 iters + end), got ${bsTable.rows.length}`);

assert.equal(bsTable.rows[0].values.lo, "0");
assert.equal(bsTable.rows[0].values.hi, "5");
assert.equal(bsTable.rows[0].values.mid, "-");

assert.equal(bsTable.rows[1].values.lo, "3");
assert.equal(bsTable.rows[1].values.hi, "5");
assert.equal(bsTable.rows[1].values.mid, "2");

assert.equal(bsTable.rows[2].values.lo, "3");
assert.equal(bsTable.rows[2].values.hi, "3");
assert.equal(bsTable.rows[2].values.mid, "4");

assert.equal(bsTable.rows[3].label, "end");
assert.equal(bsTable.rows[3].ret, "3");
assert.ok(!bsTable.columns.includes("arr"), "unchanged arr should be omitted");

// 2. Naive fib(5) in call mode: 15 rows
const fib = DSA_SAMPLES.find((s) => s.id === "fibonacci-naive");
const fibSteps = traceWithPython(fib.code);
const fibTable = buildDryRunTable(fibSteps, fib.code, { mode: "call" });
assert.equal(fibTable.rows.length, 15, `expected 15 call rows, got ${fibTable.rows.length}`);

// 3. Bubble Sort includes changing arr column
const bubble = DSA_SAMPLES.find((s) => s.id === "bubble-sort");
const bubbleSteps = traceWithPython(bubble.code);
const bubbleTable = buildDryRunTable(bubbleSteps, bubble.code, { mode: "auto" });
assert.ok(bubbleTable.columns.includes("arr"), "changing arr must be a column");

console.log("Binary Search iteration table:");
for (const r of bsTable.rows) {
  console.log(`  [${r.label}] lo=${r.values.lo} hi=${r.values.hi} mid=${r.values.mid}${r.isEnd ? ` ret=${r.ret}` : ""}`);
}
console.log(`Naive fib(5) call rows: ${fibTable.rows.length}`);
console.log(`Bubble Sort (${bubbleTable.effectiveMode}) columns: ${bubbleTable.columns.join(", ")}, rows: ${bubbleTable.rows.length}`);
console.log("All buildDryRunTable tests passed.");
