import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { buildCallTree } from "../src/features/dsa/trace/buildCallTree.js";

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

// 1. Naive fib(5)
const naiveCode = `
def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

result = fib(5)
`;

const naiveSteps = traceWithPython(naiveCode);
const naiveTree = buildCallTree(naiveSteps);

assert.equal(naiveTree.totalCalls, 15, `expected 15, got ${naiveTree.totalCalls}`);
assert.equal(naiveTree.uniqueSubproblems, 6, `expected 6, got ${naiveTree.uniqueSubproblems}`);
assert.equal(naiveTree.repeatedCalls, 9, `expected 9, got ${naiveTree.repeatedCalls}`);
assert.equal(naiveTree.repeatPercent, 60, `expected 60, got ${naiveTree.repeatPercent}`);
assert.equal(naiveTree.maxChildren, 2);

// 2. Dictionary-memoized fib(5)
const memoCode = `
memo = {}
def fib(n):
    if n in memo:
        return memo[n]
    if n <= 1:
        return n
    memo[n] = fib(n - 1) + fib(n - 2)
    return memo[n]

result = fib(5)
`;

const memoSteps = traceWithPython(memoCode);
const memoTree = buildCallTree(memoSteps);

assert.equal(memoTree.totalCalls, 9, `expected 9, got ${memoTree.totalCalls}`);

console.log(
  `Naive fib(5): totalCalls=${naiveTree.totalCalls}, unique=${naiveTree.uniqueSubproblems}, repeated=${naiveTree.repeatedCalls}, repeatPercent=${naiveTree.repeatPercent}%`
);
console.log(
  `Memo fib(5): totalCalls=${memoTree.totalCalls}, unique=${memoTree.uniqueSubproblems}, repeated=${memoTree.repeatedCalls}, repeatPercent=${memoTree.repeatPercent}%`
);
console.log("All buildCallTree tests passed.");
