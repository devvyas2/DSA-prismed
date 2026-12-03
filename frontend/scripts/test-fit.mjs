import assert from "node:assert/strict";
import { fitComplexity } from "../src/features/dsa/complexity/fitComplexity.js";

const sizes = [16, 64, 256, 1024, 4096];

// 1. O(n): 3n + 5
const linFit = fitComplexity(sizes.map((n) => ({ n, steps: 3 * n + 5 })));
assert.equal(linFit.label, "O(n)");

// 2. O(log n): 4 * log2(n) + 3
const logFit = fitComplexity(sizes.map((n) => ({ n, steps: 4 * Math.log2(n) + 3 })));
assert.equal(logFit.label, "O(log n)");

// 3. O(n^2): n^2 / 2
const quadFit = fitComplexity([8, 16, 32, 64, 128].map((n) => ({ n, steps: (n * n) / 2 })));
assert.equal(quadFit.label, "O(n^2)");

// 4. O(1): constant 7
const constFit = fitComplexity(sizes.map((n) => ({ n, steps: 7 })));
assert.equal(constFit.label, "O(1)");

// 5. Exponential: real naive fib call counts for n = 5..20 (2*F(n+1) - 1)
function fibCalls(n) {
  if (n <= 1) return 1;
  return 1 + fibCalls(n - 1) + fibCalls(n - 2);
}
const fibPoints = [5, 8, 10, 12, 14, 16, 18, 20].map((n) => ({ n, steps: fibCalls(n) }));
const expFit = fitComplexity(fibPoints);
assert.equal(expFit.label, "exponential");

// 6. O(n log n): n * log2(n) * 2
const nlognFit = fitComplexity(sizes.map((n) => ({ n, steps: n * Math.log2(n) * 2 })));
assert.equal(nlognFit.label, "O(n log n)");

for (const [name, fit] of [
  ["3n + 5", linFit],
  ["4*log2(n) + 3", logFit],
  ["n^2 / 2", quadFit],
  ["7", constFit],
  ["naive fib(5..20)", expFit],
  ["2 * n * log2(n)", nlognFit],
]) {
  console.log(`${name} -> ${fit.label} (${fit.confidence}, ${fit.formulaText})`);
}
console.log("All fitComplexity tests passed (6/6).");
