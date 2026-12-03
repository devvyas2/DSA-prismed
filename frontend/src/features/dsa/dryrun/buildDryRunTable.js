import { buildCallTree } from "../trace/buildCallTree.js";

export const MAX_DRYRUN_ROWS = 200;

function isScalar(v) {
  if (v === null) return true;
  if (typeof v === "number" && Number.isFinite(v)) return true;
  if (typeof v === "boolean") return true;
  if (typeof v === "string" && v.length <= 24) return true;
  return false;
}

export function formatCellValue(v) {
  if (v === undefined) return "-";
  if (v === null) return "None";
  if (Array.isArray(v)) {
    if (v.length <= 8) return `[${v.join(", ")}]`;
    return `[${v.slice(0, 6).join(", ")}, …(${v.length})]`;
  }
  if (typeof v === "object") {
    const s = JSON.stringify(v);
    return s.length > 28 ? `${s.slice(0, 25)}...` : s;
  }
  return String(v);
}

function findMainFunc(steps) {
  for (const s of steps) {
    if (s && s.line !== 0 && s.func && s.func !== "<module>") {
      return s.func;
    }
  }
  return "<module>";
}

function collectColumns(funcSteps) {
  const scalars = [];
  const scalarSet = new Set();
  const nonScalars = new Map(); // name -> { firstStr, changed }

  for (const s of funcSteps) {
    const vars = s.vars || {};
    for (const [k, v] of Object.entries(vars)) {
      if (isScalar(v)) {
        if (!scalarSet.has(k) && !nonScalars.has(k)) {
          scalarSet.add(k);
          scalars.push(k);
        }
      } else if (!scalarSet.has(k)) {
        const ser = JSON.stringify(v);
        if (!nonScalars.has(k)) {
          nonScalars.set(k, { firstStr: ser, changed: false });
        } else if (nonScalars.get(k).firstStr !== ser) {
          nonScalars.get(k).changed = true;
        }
      }
    }
  }

  const changedNonScalars = [];
  for (const [k, info] of nonScalars.entries()) {
    if (info.changed) changedNonScalars.push(k);
  }

  return [...scalars, ...changedNonScalars];
}

function findAnchorLine(funcSteps, lines) {
  const seenLoopLines = new Set();
  for (const s of funcSteps) {
    if (s.event === "line" && s.line > 0) {
      const text = (lines[s.line - 1] || "").trim();
      if (/^(while|for)\b/.test(text)) {
        seenLoopLines.add(s.line);
      }
    }
  }
  if (seenLoopLines.size === 0) return null;
  return Math.min(...seenLoopLines);
}

function computeChanged(prevValues, curValues, columns) {
  const changed = new Set();
  if (!prevValues) return changed;
  for (const col of columns) {
    if (curValues[col] !== prevValues[col]) {
      changed.add(col);
    }
  }
  return changed;
}

export function buildDryRunTable(steps = [], sourceCode = "", { mode = "auto" } = {}) {
  if (!Array.isArray(steps) || steps.length === 0) {
    return { columns: [], rows: [], anchorLine: null, effectiveMode: "line", truncated: false };
  }

  const lines = String(sourceCode || "").replace(/\r\n/g, "\n").split("\n");
  const mainFunc = findMainFunc(steps);
  const funcSteps = steps.filter((s) => s && s.line !== 0 && s.func === mainFunc);
  const columns = collectColumns(funcSteps);
  const anchorLine = findAnchorLine(funcSteps, lines);

  const callTree = buildCallTree(steps);
  const isRecursive = callTree.totalCalls > 1 && callTree.nodes.some((n) => n.children.length > 0);

  let effectiveMode = mode;
  if (effectiveMode === "auto") {
    if (anchorLine !== null) effectiveMode = "iteration";
    else if (isRecursive) effectiveMode = "call";
    else effectiveMode = "line";
  }

  const rawRows = [];

  if (effectiveMode === "iteration" && anchorLine !== null) {
    let iterNum = 1;
    let prevVals = null;

    for (let i = 0; i < steps.length; i += 1) {
      const s = steps[i];
      if (s.func === mainFunc && s.event === "line" && s.line === anchorLine) {
        const values = {};
        for (const col of columns) {
          values[col] = Object.prototype.hasOwnProperty.call(s.vars || {}, col)
            ? formatCellValue(s.vars[col])
            : "-";
        }
        const changed = computeChanged(prevVals, values, columns);
        rawRows.push({
          id: `iter-${iterNum}-${i}`,
          stepIndex: i,
          label: String(iterNum),
          line: s.line,
          source: (lines[s.line - 1] || "").trim(),
          values,
          ret: null,
          isEnd: false,
          changed,
        });
        prevVals = values;
        iterNum += 1;
      }
    }

    // Outermost return of mainFunc for the "end" row
    let minDepth = Infinity;
    for (const s of funcSteps) {
      if (s.event === "return" && s.depth < minDepth) minDepth = s.depth;
    }
    let endIdx = -1;
    let endStep = null;
    for (let i = steps.length - 1; i >= 0; i -= 1) {
      const s = steps[i];
      if (s.func === mainFunc && s.event === "return" && s.depth === minDepth) {
        endIdx = i;
        endStep = s;
        break;
      }
    }

    if (endStep) {
      const values = {};
      for (const col of columns) {
        values[col] = Object.prototype.hasOwnProperty.call(endStep.vars || {}, col)
          ? formatCellValue(endStep.vars[col])
          : "-";
      }
      const changed = computeChanged(prevVals, values, columns);
      rawRows.push({
        id: `iter-end-${endIdx}`,
        stepIndex: endIdx,
        label: "end",
        line: endStep.line,
        source: "return",
        values,
        ret: formatCellValue(endStep.ret),
        isEnd: true,
        changed,
      });
    }
  } else if (effectiveMode === "call") {
    const funcNodes = callTree.nodes.filter((n) => n.func === mainFunc);
    let prevVals = null;

    funcNodes.forEach((node, idx) => {
      const values = {};
      for (const col of columns) {
        values[col] = Object.prototype.hasOwnProperty.call(node.args || {}, col)
          ? formatCellValue(node.args[col])
          : "-";
      }
      const changed = computeChanged(prevVals, values, columns);
      rawRows.push({
        id: `call-${node.id}`,
        stepIndex: node.callStep,
        label: `${node.func}(${idx + 1})`,
        line: steps[node.callStep]?.line || 0,
        source: `${node.func}(...)`,
        values,
        ret: node.returnStep !== null ? formatCellValue(node.ret) : "-",
        isEnd: false,
        changed,
      });
      prevVals = values;
    });
  } else {
    let prevVals = null;
    for (let i = 0; i < steps.length; i += 1) {
      const s = steps[i];
      if (s.func === mainFunc && s.event === "line" && s.line > 0) {
        const values = {};
        for (const col of columns) {
          values[col] = Object.prototype.hasOwnProperty.call(s.vars || {}, col)
            ? formatCellValue(s.vars[col])
            : "-";
        }
        const changed = computeChanged(prevVals, values, columns);
        rawRows.push({
          id: `line-${i}`,
          stepIndex: i,
          label: `L${s.line}`,
          line: s.line,
          source: (lines[s.line - 1] || "").trim(),
          values,
          ret: null,
          isEnd: false,
          changed,
        });
        prevVals = values;
      }
    }
  }

  const truncated = rawRows.length > MAX_DRYRUN_ROWS;
  const rows = rawRows.slice(0, MAX_DRYRUN_ROWS);

  return {
    columns,
    rows,
    anchorLine,
    effectiveMode,
    truncated,
    totalRows: rawRows.length,
  };
}
