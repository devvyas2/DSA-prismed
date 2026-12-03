import apiClient from "../../../api/client";
import { buildDryRunTable } from "../dryrun/buildDryRunTable";
import { runCount } from "../tracer/runCount";
import { fitComplexity } from "../complexity/fitComplexity";
import { buildFlowMermaid } from "./buildFlowMermaid";

const NOTES_KEY = "dsa.notes";
const ATTEMPTS_KEY = "dsa.attempts";

export function listNotes() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(NOTES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function getNote(id) {
  return listNotes().find((n) => n.id === id) || null;
}

export function saveNote(note) {
  if (typeof window === "undefined") return;
  const list = listNotes().filter((n) => n.id !== note.id);
  list.unshift(note);
  window.localStorage.setItem(NOTES_KEY, JSON.stringify(list.slice(0, 50)));
}

export function deleteNote(id) {
  if (typeof window === "undefined") return;
  const list = listNotes().filter((n) => n.id !== id);
  window.localStorage.setItem(NOTES_KEY, JSON.stringify(list));
}

function readJourney(problemId) {
  if (typeof window === "undefined") return { attempts: 0, errors: [], hintsUsed: 0 };
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_KEY);
    const all = raw ? JSON.parse(raw) : [];
    const relevant = problemId ? all.filter((a) => a.problemId === problemId) : all.slice(-5);
    const errors = [];
    let hintsUsed = 0;
    for (const a of relevant) {
      if (a.errorType) {
        const desc = a.errorLine ? `${a.errorType} at line ${a.errorLine}` : a.errorType;
        if (!errors.includes(desc)) errors.push(desc);
      }
      if (typeof a.hintsUsed === "number") {
        hintsUsed = Math.max(hintsUsed, a.hintsUsed);
      }
    }
    return { attempts: relevant.length, errors, hintsUsed };
  } catch {
    return { attempts: 0, errors: [], hintsUsed: 0 };
  }
}

export async function createNoteFromRun({
  title,
  code,
  steps = [],
  problem = null,
  bench = null,
  testResults = null,
}) {
  const flowMermaid = buildFlowMermaid(steps, code);
  const dryRun = buildDryRunTable(steps, code, { mode: "auto" });

  let complexityPoints = null;
  let complexityFit = null;
  if (bench && Array.isArray(bench.sizes) && bench.sizes.length > 0) {
    const pts = [];
    for (const n of bench.sizes) {
      try {
        const res = await runCount(code, bench, n);
        if (res.error) break;
        pts.push({ n, steps: res.lines, truncated: res.truncated });
      } catch {
        break;
      }
    }
    if (pts.length >= 3) {
      complexityPoints = pts;
      complexityFit = fitComplexity(pts);
    }
  }

  const journey = readJourney(problem?.id || null);

  let studyFields;
  if (problem && problem.pattern && problem.intuition) {
    studyFields = {
      pattern: problem.pattern,
      intuition: problem.intuition,
      commonMistakes: problem.commonMistakes || [],
      edgeCases: problem.edgeCases || [],
      revision: problem.revision || [],
      source: "curated",
    };
  } else {
    try {
      const res = await apiClient.post("/api/v1/dsa/notes", {
        code: String(code || "").slice(0, 6000),
        sampleTitle: title,
        measuredComplexity: complexityFit?.label || null,
        errorsSeen: journey.errors.slice(0, 5),
      });
      studyFields = res.data;
    } catch {
      studyFields = {
        pattern: `${title} Pattern`,
        intuition: "Trace small inputs step by step to verify loop bounds and return values.",
        commonMistakes: [
          "Off-by-one errors on array bounds or loop ranges.",
          "Forgetting to update loop state, causing an infinite loop.",
          "Not guarding empty or single-element inputs.",
        ],
        edgeCases: [
          "Empty input or base case.",
          "Single-element input.",
          "Absent target or duplicate values.",
        ],
        revision: [
          `Review how ${title} updates its variables.`,
          "Check termination conditions first.",
          "Verify index bounds stay within 0..len-1.",
          complexityFit ? `Measured behaviour: ${complexityFit.label}.` : "Test on small inputs by hand.",
          "Check return values on edge cases.",
        ],
        source: "template",
      };
    }
  }

  const testSummary = Array.isArray(testResults)
    ? {
        total: testResults.length,
        passed: testResults.filter((r) => r.status === "pass").length,
      }
    : null;

  const note = {
    id: `note-${Date.now().toString(36)}`,
    title: title || problem?.title || "DSA Study Note",
    statement: problem?.statement || null,
    createdAt: Date.now(),
    code,
    flowMermaid,
    dryRun: {
      columns: dryRun.columns,
      rows: dryRun.rows.map((r) => ({
        label: r.label,
        source: r.source,
        values: r.values,
        ret: r.ret,
      })),
      effectiveMode: dryRun.effectiveMode,
    },
    complexityPoints,
    complexityFit,
    testSummary,
    journey,
    ...studyFields,
  };

  saveNote(note);
  return note;
}
