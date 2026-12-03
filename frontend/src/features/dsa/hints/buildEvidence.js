function compactVars(vars) {
  if (!vars || typeof vars !== "object") return {};
  const out = {};
  const entries = Object.entries(vars);
  for (const [k, v] of entries) {
    if (Object.keys(out).length >= 12) break;
    if (v === null || typeof v === "number" || typeof v === "boolean") {
      out[k] = v;
    } else if (typeof v === "string") {
      out[k] = v.length <= 24 ? v : `${v.slice(0, 21)}...`;
    } else if (Array.isArray(v)) {
      out[`${k}_len`] = v.length;
    } else if (typeof v === "object") {
      out[`${k}_keys`] = Object.keys(v).length;
    }
  }
  return out;
}

function findArrayInfo(rawVars, lineText) {
  if (!rawVars || typeof rawVars !== "object") return null;
  const subMatch = lineText.match(/\b([a-zA-Z_]\w*)\s*\[\s*([a-zA-Z_]\w*)\s*\]/);
  if (subMatch && Array.isArray(rawVars[subMatch[1]])) {
    return {
      arrName: subMatch[1],
      arrLen: rawVars[subMatch[1]].length,
      idxVar: subMatch[2],
      idxVal: rawVars[subMatch[2]],
    };
  }
  for (const [k, v] of Object.entries(rawVars)) {
    if (Array.isArray(v)) {
      return { arrName: k, arrLen: v.length, idxVar: "index", idxVal: null };
    }
  }
  return null;
}

function findStuckVars(steps) {
  const tail = steps.slice(-25).filter((s) => s && s.event === "line" && s.vars);
  if (tail.length < 3) return [];
  const first = tail[0].vars;
  const stuck = [];
  for (const [k, v] of Object.entries(first)) {
    if (typeof v !== "number" && typeof v !== "boolean") continue;
    if (tail.every((s) => s.vars[k] === v)) {
      stuck.push(k);
    }
  }
  return stuck.slice(0, 4);
}

export function buildEvidence({
  steps = [],
  sourceCode = "",
  testResult = null,
  divergence = null,
} = {}) {
  const lines = String(sourceCode || "").replace(/\r\n/g, "\n").split("\n");
  const errIdx = steps.findIndex((s) => s && s.event === "error");
  const errStep = errIdx !== -1 ? steps[errIdx] : null;

  let kind = "wrong-output";
  if (testResult?.status === "timeout" || errStep?.msg?.includes("Too many steps")) {
    kind = "timeout";
  } else if (errStep || divergence?.kind === "error") {
    kind = "error";
  } else if (divergence?.kind === "diverged") {
    kind = "diverged";
  }

  let stepIndex = Math.max(0, steps.length - 1);
  if (kind === "error" || kind === "timeout") {
    stepIndex = errIdx !== -1 ? errIdx : divergence?.studentStepIndex ?? stepIndex;
  } else if (kind === "diverged") {
    stepIndex = divergence.studentStepIndex ?? stepIndex;
  }

  const refStep = steps[stepIndex] || steps[steps.length - 1] || {};
  const line = refStep.line || 0;
  const lineText = line > 0 ? (lines[line - 1] || "").trim() : "";
  const rawVars = refStep.vars || {};
  const vars = compactVars(rawVars);

  const errorType = errStep?.etype || (kind === "timeout" ? "Timeout" : null);
  const errorMsg = errStep?.msg || null;
  const expected = divergence?.kind === "diverged" ? divergence.expected : testResult?.expected ?? null;
  const actual = divergence?.kind === "diverged" ? divergence.actual : testResult?.actual ?? null;

  const facts = [];
  let templates = {
    1: `Check step ${stepIndex + 1} on line ${line}. What does your code assume here?`,
    2: `Look closely at line ${line} (\`${lineText}\`) and trace the values before it runs.`,
    3: `Fix the logic on line ${line} (\`${lineText}\`) so it matches the expected behaviour.`,
  };

  if (kind === "error") {
    const arrInfo = findArrayInfo(rawVars, lineText);
    if (errorType === "IndexError" && arrInfo) {
      const validRange = arrInfo.arrLen > 0 ? `0-${arrInfo.arrLen - 1}` : "empty";
      // Mention any bound variables (e.g. lo, hi) that equal arrLen
      const equalBounds = Object.entries(rawVars).filter(
        ([k, v]) => typeof v === "number" && v === arrInfo.arrLen && k !== arrInfo.idxVar
      );
      if (equalBounds.length > 0) {
        const boundStr = equalBounds.map(([k, v]) => `${k} = ${v}`).join(", ");
        facts.push(
          `At step ${stepIndex + 1}, ${boundStr} but ${arrInfo.arrName} has ${arrInfo.arrLen} items (valid indexes ${validRange}).`
        );
      }
      if (arrInfo.idxVal !== null && arrInfo.idxVal !== undefined) {
        facts.push(
          `Line ${line} reads ${arrInfo.arrName}[${arrInfo.idxVar}] with ${arrInfo.idxVar} = ${arrInfo.idxVal} (valid indexes ${validRange}).`
        );
      }

      const upperPref = equalBounds.find(([k]) => /^(hi|high|right|r|end)$/i.test(k));
      const boundName = upperPref ? upperPref[0] : (equalBounds[0]?.[0] || "hi");
      templates = {
        1: `Look at step ${stepIndex + 1} on line ${line}. What are the valid indexes for \`${arrInfo.arrName}\` when it has ${arrInfo.arrLen} items?`,
        2: `On line ${line} (\`${lineText}\`), \`${arrInfo.idxVar}\` reaches ${arrInfo.idxVal ?? "out of bounds"} (valid range ${validRange}). Check how your upper bound \`${boundName}\` is set.`,
        3: `\`${boundName}\` was set to \`len(${arrInfo.arrName})\` instead of the last valid index. Use \`${boundName} = len(${arrInfo.arrName}) - 1\`.`,
      };
    } else {
      facts.push(`At step ${stepIndex + 1} (line ${line}), Python raised ${errorType || "Error"}: ${errorMsg || "execution failed"}.`);
      templates = {
        1: `Something crashed at step ${stepIndex + 1} around line ${line}. What value could be unexpected there?`,
        2: `At step ${stepIndex + 1}, line ${line} (\`${lineText}\`) raised ${errorType || "an error"}: ${errorMsg}.`,
        3: `Fix line ${line} (\`${lineText}\`) to guard against ${errorType || "this error"} (${errorMsg}).`,
      };
    }
  } else if (kind === "timeout") {
    const stuck = findStuckVars(steps);
    facts.push(`Execution stopped after ${steps.length} steps near line ${line} (\`${lineText}\`).`);
    if (stuck.length > 0) {
      facts.push(`Variables that stopped changing near the end: ${stuck.join(", ")}.`);
    }
    const stuckText = stuck.length > 0 ? stuck.join(", ") : "your loop bounds";
    templates = {
      1: `Your loop hit the ${steps.length}-step limit. Which variable is supposed to change on every iteration so the loop ends?`,
      2: `Near line ${line} (\`${lineText}\`), ${stuckText} stopped changing, keeping the loop running forever.`,
      3: `Make sure your loop shrinks the range on every step (for example, update \`lo = mid + 1\` or \`hi = mid - 1\` instead of leaving it unchanged).`,
    };
  } else if (kind === "diverged") {
    const diffKeys = Object.keys(expected || {}).filter(
      (k) => JSON.stringify(expected[k]) !== JSON.stringify(actual?.[k])
    );
    const firstKey = diffKeys[0] || Object.keys(actual || {})[0] || "variable";
    const expStr = JSON.stringify(expected?.[firstKey]);
    const actStr = JSON.stringify(actual?.[firstKey]);
    facts.push(`At step ${stepIndex + 1} (line ${line}), ${firstKey} became ${actStr} instead of ${expStr}.`);
    facts.push(`Line ${line} is \`${lineText}\`.`);

    templates = {
      1: `Watch \`${firstKey}\` around step ${stepIndex + 1} (line ${line}). Does it update the way you expect?`,
      2: `At step ${stepIndex + 1} on line ${line} (\`${lineText}\`), \`${firstKey}\` is ${actStr}, whereas the reference has ${expStr}.`,
      3: `Check the update or condition leading to line ${line} (\`${lineText}\`) so \`${firstKey}\` becomes ${expStr} instead of ${actStr}.`,
    };
  } else {
    const argsStr = testResult?.args ? JSON.stringify(testResult.args) : "the input";
    const expStr = JSON.stringify(expected);
    const actStr = JSON.stringify(actual);
    facts.push(`For input ${argsStr}, your function returned ${actStr} instead of ${expStr}.`);
    templates = {
      1: `Compare your output (${actStr}) with the expected output (${expStr}) for ${argsStr}. Which case behaves differently?`,
      2: `For ${argsStr}, execution ended around line ${line} returning ${actStr} instead of ${expStr}.`,
      3: `Adjust your condition or return expression near line ${line} (\`${lineText}\`) so ${argsStr} returns ${expStr}.`,
    };
  }

  return {
    kind,
    line,
    lineText,
    errorType,
    errorMsg,
    stepIndex,
    vars,
    expected,
    actual,
    facts,
    templates,
  };
}

export function getTemplateHint(evidence, level = 1) {
  return evidence?.templates?.[level] || evidence?.templates?.[1] || "Trace step by step and check your bounds.";
}
