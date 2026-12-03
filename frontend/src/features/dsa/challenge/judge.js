import { runTrace } from "../tracer/runTrace";

export function buildTestHarness(userCode, functionName, args) {
  const argsJsonLiteral = JSON.stringify(JSON.stringify(args));
  return `${userCode}\nimport json as __json__\n__args__ = __json__.loads(${argsJsonLiteral})\n__result__ = ${functionName}(*__args__)\n`;
}

function extractOutermostReturn(steps, functionName) {
  const returns = steps.filter((s) => s.event === "return" && s.func === functionName);
  if (returns.length === 0) return undefined;
  let minDepth = Infinity;
  for (const r of returns) {
    if (r.depth < minDepth) minDepth = r.depth;
  }
  const outermost = returns.filter((r) => r.depth === minDepth);
  return outermost[outermost.length - 1]?.ret;
}

export async function runAgainstTests(problem, studentCode) {
  const results = [];

  for (let index = 0; index < problem.tests.length; index += 1) {
    const tc = problem.tests[index];
    const harness = buildTestHarness(studentCode, problem.functionName, tc.args);
    const steps = await runTrace(harness);

    const errStep = steps.find((s) => s.event === "error") || null;
    if (errStep) {
      const isTimeout = Boolean(errStep.msg && errStep.msg.includes("Too many steps"));
      results.push({
        index,
        args: tc.args,
        expected: tc.expected,
        actual: null,
        status: isTimeout ? "timeout" : "error",
        steps,
        error: errStep,
      });
      continue;
    }

    const actual = extractOutermostReturn(steps, problem.functionName);
    const passed = JSON.stringify(actual) === JSON.stringify(tc.expected);
    results.push({
      index,
      args: tc.args,
      expected: tc.expected,
      actual,
      status: passed ? "pass" : "fail",
      steps,
      error: null,
    });
  }

  return results;
}

export async function runReferenceForTest(problem, testCase) {
  const harness = buildTestHarness(problem.referenceCode, problem.functionName, testCase.args);
  return runTrace(harness);
}
