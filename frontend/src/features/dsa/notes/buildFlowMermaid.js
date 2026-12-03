function sanitizeLabel(text) {
  return String(text || "")
    .replace(/"/g, "'")
    .replace(/\[/g, "(")
    .replace(/\]/g, ")")
    .replace(/\{/g, "(")
    .replace(/\}/g, ")")
    .trim();
}

function truncateText(text, maxLen = 40) {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}

export function buildFlowMermaid(steps = [], sourceCode = "") {
  if (!Array.isArray(steps) || steps.length === 0) {
    return 'flowchart TD\n  Start(["Start"]) --> End(["End"])';
  }

  const lines = String(sourceCode || "").replace(/\r\n/g, "\n").split("\n");
  const hasUserFuncs = steps.some((s) => s && s.event === "line" && s.line > 0 && s.func !== "<module>");

  const execLines = steps.filter((s) => {
    if (!s || s.event !== "line" || s.line <= 0) return false;
    if (hasUserFuncs && s.func === "<module>") return false;
    return true;
  });

  if (execLines.length === 0) {
    return 'flowchart TD\n  Start(["Start"]) --> End(["End"])';
  }

  const distinctLines = [];
  const lineSet = new Set();
  for (const s of execLines) {
    if (!lineSet.has(s.line)) {
      lineSet.add(s.line);
      distinctLines.push(s.line);
    }
  }

  const MAX_NODES = 25;
  const overflow = distinctLines.length > MAX_NODES;
  const keptLines = overflow ? new Set(distinctLines.slice(0, MAX_NODES - 1)) : new Set(distinctLines);

  const nodeIdFor = (ln) => (keptLines.has(ln) ? `L${ln}` : "More");

  const nodeDefs = ['  Start(["Start"])'];
  for (const ln of distinctLines) {
    if (!keptLines.has(ln)) continue;
    const rawText = (lines[ln - 1] || "").trim();
    const isBranch = /^(if|elif|while|for)\b/.test(rawText);
    const label = sanitizeLabel(truncateText(`L${ln}: ${rawText}`, 40));
    if (isBranch) {
      nodeDefs.push(`  L${ln}{"${label}"}`);
    } else {
      nodeDefs.push(`  L${ln}["${label}"]`);
    }
  }
  if (overflow) {
    nodeDefs.push('  More["..."]');
  }
  nodeDefs.push('  End(["End"])');

  const edgeOrder = [];
  const edgeCounts = new Map();
  const addEdge = (from, to) => {
    if (from === to && from === "More") return;
    const key = `${from}->${to}`;
    if (!edgeCounts.has(key)) {
      edgeOrder.push([from, to]);
      edgeCounts.set(key, 0);
    }
    edgeCounts.set(key, edgeCounts.get(key) + 1);
  };

  addEdge("Start", nodeIdFor(execLines[0].line));
  for (let i = 0; i < execLines.length - 1; i += 1) {
    addEdge(nodeIdFor(execLines[i].line), nodeIdFor(execLines[i + 1].line));
  }
  addEdge(nodeIdFor(execLines[execLines.length - 1].line), "End");

  const edgeLines = edgeOrder.map(([from, to]) => {
    const cnt = edgeCounts.get(`${from}->${to}`);
    return cnt > 1 ? `  ${from} -->|x${cnt}| ${to}` : `  ${from} --> ${to}`;
  });

  return ["flowchart TD", ...nodeDefs, ...edgeLines].join("\n");
}
