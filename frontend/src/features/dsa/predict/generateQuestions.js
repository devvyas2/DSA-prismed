const POINTER_NAMES = new Set([
  "i", "j", "k", "lo", "hi", "mid", "left", "right",
  "low", "high", "l", "r", "start", "end",
  "curr", "slow", "fast", "idx", "index", "p", "q",
]);

function isScalar(v) {
  if (typeof v === "number" && Number.isFinite(v)) return true;
  if (typeof v === "boolean") return true;
  if (typeof v === "string" && v.length <= 24) return true;
  return false;
}

function seededShuffle(arr, seed) {
  const copy = [...arr];
  let s = (seed * 2654435761 + 17) >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatLineVars(lineText, vars) {
  if (!vars) return [];
  const ids = lineText.match(/\b[a-zA-Z_]\w*\b/g) || [];
  const seen = new Set();
  const pairs = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    if (Object.prototype.hasOwnProperty.call(vars, id)) {
      seen.add(id);
      const val = vars[id];
      const str = Array.isArray(val) ? `[${val.length} items]` : JSON.stringify(val);
      pairs.push(`${id} = ${str}`);
    }
  }
  return pairs;
}

function buildValueDistractors(correct, oldVal) {
  const correctStr = String(correct);
  const pool = [];

  if (oldVal !== undefined && isScalar(oldVal) && String(oldVal) !== correctStr) {
    pool.push(String(oldVal));
  }

  if (typeof correct === "number") {
    const candidates = [
      correct + 1,
      correct - 1,
      correct + 2,
      correct * 2,
      correct - 2,
      correct + 3,
      0,
    ];
    for (const c of candidates) {
      const s = String(c);
      if (s !== correctStr && !pool.includes(s)) {
        pool.push(s);
      }
      if (pool.length >= 3) break;
    }
  } else if (typeof correct === "boolean") {
    for (const c of [String(!correct), "None", "0"]) {
      if (c !== correctStr && !pool.includes(c)) pool.push(c);
      if (pool.length >= 3) break;
    }
  } else {
    for (const c of ['""', "None", "?", "0"]) {
      if (c !== correctStr && !pool.includes(c)) pool.push(c);
      if (pool.length >= 3) break;
    }
  }

  return pool.slice(0, 3);
}

export function generateQuestions(steps = [], sourceCode = "", { level = "few" } = {}) {
  if (!Array.isArray(steps) || steps.length < 2) return [];

  const lines = String(sourceCode || "").replace(/\r\n/g, "\n").split("\n");
  const hasUserFuncs = steps.some((s) => s.event === "line" && s.func && s.func !== "<module>");

  // Collect executable lines per function for branch distractors
  const funcLinesMap = new Map();
  for (const s of steps) {
    if (s.event === "line" && s.line > 0 && s.func) {
      if (!funcLinesMap.has(s.func)) funcLinesMap.set(s.func, new Set());
      funcLinesMap.get(s.func).add(s.line);
    }
  }

  const allEligible = [];

  for (let i = 0; i < steps.length - 1; i += 1) {
    const cur = steps[i];
    const nxt = steps[i + 1];

    if (!cur || !nxt) continue;
    if (cur.event !== "line" || cur.line <= 0) continue;
    if (hasUserFuncs && cur.func === "<module>") continue;
    if (nxt.event === "error") continue;

    const srcTrimmed = (lines[cur.line - 1] || "").trim();
    if (!srcTrimmed) continue;

    // 1. BRANCH question check
    if (/^(if|elif|while|for)\b/.test(srcTrimmed)) {
      if (nxt.line <= 0 || nxt.func !== cur.func) continue;
      const nextLine = nxt.line;
      const nextTrimmed = (lines[nextLine - 1] || "").trim();
      const correctOption = `line ${nextLine}: ${nextTrimmed}`;

      const candidateLines = Array.from(funcLinesMap.get(cur.func) || [])
        .filter((ln) => ln !== nextLine && ln !== cur.line && (lines[ln - 1] || "").trim().length > 0)
        .sort((a, b) => a - b);

      // If function has few visited lines, include other non-empty lines from source
      if (candidateLines.length < 3) {
        for (let ln = 1; ln <= lines.length; ln += 1) {
          const t = (lines[ln - 1] || "").trim();
          if (
            ln !== nextLine &&
            ln !== cur.line &&
            t &&
            !t.startsWith("#") &&
            !t.startsWith("def ") &&
            !candidateLines.includes(ln)
          ) {
            candidateLines.push(ln);
          }
          if (candidateLines.length >= 6) break;
        }
      }

      const distractors = seededShuffle(candidateLines, i + 7)
        .slice(0, 3)
        .map((ln) => `line ${ln}: ${(lines[ln - 1] || "").trim()}`);

      if (distractors.length === 0) continue;

      const options = seededShuffle([correctOption, ...distractors], i);
      const answerIndex = options.indexOf(correctOption);
      const varParts = formatLineVars(srcTrimmed, cur.vars);
      const contextStr = varParts.length > 0 ? ` with ${varParts.join(", ")}` : "";
      const explanation = `\`${srcTrimmed}\`${contextStr} -> next is line ${nextLine}.`;

      allEligible.push({
        id: `q-${i}-branch-${cur.line}`,
        atIndex: i,
        type: "branch",
        prompt: `The condition on line ${cur.line} is checked. Which line runs next?`,
        options,
        answerIndex,
        explanation,
      });
      continue;
    }

    // 2. VALUE question check (same frame only)
    if (nxt.func !== cur.func || nxt.depth !== cur.depth) continue;
    const curVars = cur.vars || {};
    const nxtVars = nxt.vars || {};

    const changedScalars = Object.keys(nxtVars).filter((k) => {
      if (!isScalar(nxtVars[k])) return false;
      if (!Object.prototype.hasOwnProperty.call(curVars, k)) return true;
      return nxtVars[k] !== curVars[k];
    });

    if (changedScalars.length === 0) continue;

    // Prefer pointer-like names
    const chosenVar = changedScalars.find((k) => POINTER_NAMES.has(k)) || changedScalars[0];
    const correctVal = nxtVars[chosenVar];
    const oldVal = curVars[chosenVar];
    const correctStr = String(correctVal);
    const distractors = buildValueDistractors(correctVal, oldVal);
    if (distractors.length < 3) continue;

    const options = seededShuffle([correctStr, ...distractors], i);
    const answerIndex = options.indexOf(correctStr);
    const varParts = formatLineVars(srcTrimmed, curVars);
    const contextStr = varParts.length > 0 ? ` with ${varParts.join(" and ")}` : "";
    const explanation = `\`${srcTrimmed}\`${contextStr} gives ${correctStr}.`;

    allEligible.push({
      id: `q-${i}-val-${chosenVar}`,
      atIndex: i,
      type: "value",
      variable: chosenVar,
      prompt: `After line ${cur.line} runs, what will \`${chosenVar}\` be?`,
      options,
      answerIndex,
      explanation,
    });
  }

  if (level === "all") return allEligible;

  const cap = level === "more" ? 12 : 5;
  if (allEligible.length <= cap) return allEligible;

  // First take first occurrence of each distinct branch line and distinct assignment line
  const picked = new Set();
  const seenKeys = new Set();

  for (let idx = 0; idx < allEligible.length; idx += 1) {
    const q = allEligible[idx];
    const lineNum = steps[q.atIndex].line;
    const key = `${q.type}:${lineNum}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      picked.add(idx);
      if (picked.size >= cap) break;
    }
  }

  // Fill remaining evenly spaced
  if (picked.size < cap) {
    const remaining = allEligible
      .map((_, idx) => idx)
      .filter((idx) => !picked.has(idx));
    const needed = cap - picked.size;
    for (let k = 0; k < needed && remaining.length > 0; k += 1) {
      const pos = Math.floor(((k + 0.5) * remaining.length) / needed);
      picked.add(remaining[Math.min(pos, remaining.length - 1)]);
    }
  }

  return Array.from(picked)
    .sort((a, b) => a - b)
    .map((idx) => allEligible[idx]);
}
