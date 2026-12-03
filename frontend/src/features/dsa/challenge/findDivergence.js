function buildWatchSequence(steps, watch) {
  const seq = [];
  for (let i = 0; i < steps.length; i += 1) {
    const s = steps[i];
    if (!s || !s.vars || s.event === "error") continue;

    const hasAll = watch.every((w) => Object.prototype.hasOwnProperty.call(s.vars, w));
    if (!hasAll) continue;

    const tuple = {};
    for (const w of watch) {
      tuple[w] = s.vars[w];
    }
    const key = JSON.stringify(tuple);
    if (seq.length === 0 || seq[seq.length - 1].key !== key) {
      seq.push({ tuple, key, stepIndex: i, line: s.line });
    }
  }
  return seq;
}

export function findDivergence(problem, referenceSteps = [], studentSteps = []) {
  const watch = Array.isArray(problem?.watch) ? problem.watch : [];
  const errIdx = studentSteps.findIndex((s) => s && s.event === "error");

  if (watch.length === 0) {
    if (errIdx !== -1) {
      return {
        kind: "error",
        studentStepIndex: errIdx,
        expected: {},
        actual: {},
        error: studentSteps[errIdx],
      };
    }
    return {
      kind: "no-watch",
      studentStepIndex: Math.max(0, studentSteps.length - 1),
      expected: {},
      actual: {},
    };
  }

  const refSeq = buildWatchSequence(referenceSteps, watch);
  const stuSeq = buildWatchSequence(studentSteps, watch);

  if (stuSeq.length === 0) {
    if (errIdx !== -1) {
      return {
        kind: "error",
        studentStepIndex: errIdx,
        expected: {},
        actual: {},
        error: studentSteps[errIdx],
      };
    }
    return {
      kind: "no-watch",
      studentStepIndex: 0,
      expected: {},
      actual: {},
    };
  }

  const minLen = Math.min(refSeq.length, stuSeq.length);
  for (let i = 0; i < minLen; i += 1) {
    if (refSeq[i].key !== stuSeq[i].key) {
      if (errIdx !== -1 && errIdx <= stuSeq[i].stepIndex) {
        return {
          kind: "error",
          studentStepIndex: errIdx,
          expected: {},
          actual: {},
          error: studentSteps[errIdx],
        };
      }
      return {
        kind: "diverged",
        studentStepIndex: stuSeq[i].stepIndex,
        expected: refSeq[i].tuple,
        actual: stuSeq[i].tuple,
      };
    }
  }

  if (errIdx !== -1) {
    return {
      kind: "error",
      studentStepIndex: errIdx,
      expected: {},
      actual: {},
      error: studentSteps[errIdx],
    };
  }

  if (stuSeq.length !== refSeq.length) {
    if (stuSeq.length < refSeq.length) {
      const nextRef = refSeq[stuSeq.length];
      const lastStu = stuSeq[stuSeq.length - 1];
      return {
        kind: "diverged",
        studentStepIndex: lastStu ? lastStu.stepIndex : 0,
        expected: nextRef.tuple,
        actual: lastStu ? lastStu.tuple : {},
      };
    }
    const extraStu = stuSeq[refSeq.length];
    const lastRef = refSeq[refSeq.length - 1];
    return {
      kind: "diverged",
      studentStepIndex: extraStu.stepIndex,
      expected: lastRef ? lastRef.tuple : {},
      actual: extraStu.tuple,
    };
  }

  return {
    kind: "none",
    studentStepIndex: 0,
    expected: {},
    actual: {},
  };
}
