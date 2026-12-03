import assert from "node:assert/strict";
import { findDivergence } from "../src/features/dsa/challenge/findDivergence.js";

const bsProblem = { id: "binary-search", watch: ["lo", "hi"] };

// 1. Identical watch sequences -> none
{
  const ref = [
    { event: "line", line: 3, vars: { lo: 0, hi: 5 } },
    { event: "line", line: 7, vars: { lo: 3, hi: 5 } },
  ];
  const stu = [
    { event: "line", line: 3, vars: { lo: 0, hi: 5 } },
    { event: "line", line: 7, vars: { lo: 3, hi: 5 } },
  ];
  const res = findDivergence(bsProblem, ref, stu);
  assert.equal(res.kind, "none");
}

// 2. Diverged watch tuple -> returns studentStepIndex and expected vs actual
{
  const ref = [
    { event: "line", line: 3, vars: { lo: 0, hi: 5 } },
    { event: "line", line: 9, vars: { lo: 0, hi: 2 } },
  ];
  const stu = [
    { event: "line", line: 3, vars: { lo: 0, hi: 5 } },
    { event: "line", line: 9, vars: { lo: 0, hi: 3 } },
  ];
  const res = findDivergence(bsProblem, ref, stu);
  assert.equal(res.kind, "diverged");
  assert.equal(res.studentStepIndex, 1);
  assert.deepEqual(res.expected, { lo: 0, hi: 2 });
  assert.deepEqual(res.actual, { lo: 0, hi: 3 });
}

// 3. Student hits an error before any watch divergence -> kind: "error"
{
  const ref = [
    { event: "line", line: 3, vars: { lo: 0, hi: 5 } },
  ];
  const stu = [
    { event: "line", line: 3, vars: { lo: 0, hi: 5 } },
    { event: "error", line: 5, etype: "IndexError", msg: "list index out of range", vars: { lo: 0, hi: 5 } },
  ];
  const res = findDivergence(bsProblem, ref, stu);
  assert.equal(res.kind, "error");
  assert.equal(res.studentStepIndex, 1);
}

// 4. Student renamed watch variables -> kind: "no-watch"
{
  const ref = [{ event: "line", line: 3, vars: { lo: 0, hi: 5 } }];
  const stu = [{ event: "line", line: 3, vars: { left_idx: 0, right_idx: 5 } }];
  const res = findDivergence(bsProblem, ref, stu);
  assert.equal(res.kind, "no-watch");
}

// 5. Problem with empty watch list (fib) -> kind: "no-watch"
{
  const fibProblem = { id: "fibonacci", watch: [] };
  const res = findDivergence(fibProblem, [{ event: "line", line: 2, vars: { n: 3 } }], [{ event: "line", line: 2, vars: { n: 3 } }]);
  assert.equal(res.kind, "no-watch");
}

console.log("All findDivergence unit tests passed (5/5).");
