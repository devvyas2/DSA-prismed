import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import { IconAlert, IconCheck, IconX } from "../../../shared/Icons";
import problems from "./problems.json";
import { runAgainstTests, runReferenceForTest } from "./judge";
import { findDivergence } from "./findDivergence";
import { logAttempt, updateLatestAttemptHints } from "./attempts";
import { useTrace } from "../lab/useTrace";
import TraceViewport from "../lab/TraceViewport";
import HintLadder from "../hints/HintLadder";
import ComplexityLab from "../complexity/ComplexityLab";
import { DSA_SAMPLES } from "../lab/samples";
import { createNoteFromRun } from "../notes/notesStore";
import { useLoyalty } from "../../../shared/LoyaltyContext";

function formatVal(v) {
  if (v === undefined) return "undefined";
  if (v === null) return "None";
  return JSON.stringify(v);
}

export default function DsaChallengePage() {
  const [searchParams] = useSearchParams();
  const initialProblem = (() => {
    const q = searchParams.get("problem");
    return problems.find((p) => p.id === q) || problems[0];
  })();
  const [problemId, setProblemId] = useState(initialProblem.id);
  const problem = useMemo(() => problems.find((p) => p.id === problemId) || problems[0], [problemId]);

  const [code, setCode] = useState(initialProblem.starterCode);
  const [checking, setChecking] = useState(false);
  const [results, setResults] = useState(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [diagnosis, setDiagnosis] = useState(null); // { div, testCase }
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [showComplexity, setShowComplexity] = useState(false);
  const [makingNotes, setMakingNotes] = useState(false);

  const navigate = useNavigate();
  const trace = useTrace();
  const { triggerReward } = useLoyalty();

  const handleSelectProblem = (id) => {
    const next = problems.find((p) => p.id === id);
    if (!next) return;
    setProblemId(id);
    setCode(next.starterCode);
    setResults(null);
    setDiagnosis(null);
    setBannerDismissed(false);
    setDebugMode(false);
    setHintsUsed(0);
    setShowComplexity(false);
    trace.reset();
  };

  const handleCheck = async () => {
    setChecking(true);
    setDiagnosis(null);
    setBannerDismissed(false);
    setDebugMode(false);
    setShowComplexity(false);
    trace.reset();

    try {
      const res = await runAgainstTests(problem, code);
      setResults(res);

      const firstFail = res.find((r) => r.status !== "pass") || null;
      const failLine = firstFail?.error?.line || null;
      const failLineText = failLine
        ? (String(code || "").split("\n")[failLine - 1] || "").trim().slice(0, 80)
        : null;
      logAttempt({
        problemId: problem.id,
        passed: !firstFail,
        failedTestIndex: firstFail ? firstFail.index : null,
        errorType: firstFail?.error?.etype || (firstFail?.status === "timeout" ? "Timeout" : null),
        errorLine: failLine,
        lineText: failLineText,
        hintsUsed,
      });

      if (!firstFail) {
        const awardedKey = "dsa.challengeAwarded";
        try {
          const raw = window.localStorage.getItem(awardedKey);
          const set = new Set(raw ? JSON.parse(raw) : []);
          if (!set.has(problem.id)) {
            set.add(problem.id);
            window.localStorage.setItem(awardedKey, JSON.stringify(Array.from(set)));
            const reward = Math.max(5, 20 - 5 * hintsUsed);
            triggerReward("dsa_challenge", problem.id, reward);
          }
        } catch {
          // ignore
        }
      }
    } finally {
      setChecking(false);
    }
  };

  const firstFailingTest = useMemo(
    () => (results ? results.find((r) => r.status !== "pass") || null : null),
    [results]
  );

  const allPassed = Boolean(results && results.length > 0 && !firstFailingTest);

  const handleMakeNotes = async () => {
    if (!allPassed || makingNotes) return;
    setMakingNotes(true);
    try {
      const sampleSteps = results?.[results.length - 1]?.steps || [];
      const note = await createNoteFromRun({
        title: problem.title,
        code,
        steps: sampleSteps,
        problem,
        bench: problem.bench || null,
        testResults: results,
      });
      navigate(`/dsa/notes/${note.id}`);
    } finally {
      setMakingNotes(false);
    }
  };

  const handleWhereWrong = async () => {
    if (!firstFailingTest) return;
    setDiagnosing(true);
    setBannerDismissed(false);
    try {
      const refSteps = await runReferenceForTest(problem, firstFailingTest);
      const div = findDivergence(problem, refSteps, firstFailingTest.steps);
      setDiagnosis({ div, testCase: firstFailingTest });
      trace.loadTrace(firstFailingTest.steps, div.studentStepIndex);
      setDebugMode(true);
    } finally {
      setDiagnosing(false);
    }
  };

  const codeLines = useMemo(() => code.replace(/\r\n/g, "\n").split("\n"), [code]);
  const traceCurrent = trace.current;
  const tracePrevious = trace.previous;
  const activeLine = useMemo(() => {
    if (!debugMode || !traceCurrent) return null;
    if (traceCurrent.event === "error") return traceCurrent.line || tracePrevious?.line || null;
    return tracePrevious?.line || null;
  }, [debugMode, traceCurrent, tracePrevious]);
  const activeLineText = activeLine ? codeLines[activeLine - 1] || "" : "";

  const divergenceSummary = useMemo(() => {
    if (!diagnosis || diagnosis.div.kind !== "diverged") return "";
    const keys = problem.watch || [];
    const diffs = [];
    for (const k of keys) {
      const exp = formatVal(diagnosis.div.expected?.[k]);
      const act = formatVal(diagnosis.div.actual?.[k]);
      if (exp !== act) {
        diffs.push(`expected ${k} = ${exp}, you got ${k} = ${act}`);
      }
    }
    return diffs.length > 0
      ? diffs.join("; ")
      : `expected ${formatVal(diagnosis.div.expected)}, got ${formatVal(diagnosis.div.actual)}`;
  }, [diagnosis, problem.watch]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/dsa/lab" backLabel="DSA Lab" title="Challenge Mode" />

      <main
        className="page-enter"
        style={{
          maxWidth: "1400px",
          margin: "0 auto",
          padding: "var(--space-5)",
          width: "100%",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        {/* Top Bar: Problem Picker + Check Button */}
        <GlassPanel
          style={{
            padding: "var(--space-3) var(--space-4)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-3)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
            {problems.map((p) => {
              const active = p.id === problem.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProblem(p.id)}
                  className="glass-control"
                  style={{
                    padding: "6px 12px",
                    fontSize: "13px",
                    fontWeight: active ? 600 : 500,
                    background: active ? "var(--accent-soft)" : "var(--surface-2)",
                    borderColor: active ? "var(--accent)" : "var(--border)",
                    color: active ? "var(--accent-hover)" : "var(--text-secondary)",
                  }}
                >
                  {p.title}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            {debugMode && (
              <button
                type="button"
                onClick={() => setDebugMode(false)}
                className="glass-control"
                style={{ padding: "7px 12px", fontSize: "13px" }}
              >
                Edit Code
              </button>
            )}
            <button
              type="button"
              onClick={handleCheck}
              disabled={checking}
              className="glass-control glass-btn-primary"
              style={{
                padding: "7px 16px",
                fontSize: "13px",
                opacity: checking ? 0.65 : 1,
              }}
            >
              {checking ? "Checking..." : "Check my code"}
            </button>
          </div>
        </GlassPanel>

        {/* Dismissible Diagnosis Banner (does not block code or 3D view) */}
        {diagnosis && !bannerDismissed && (
          <GlassPanel
            style={{
              padding: "var(--space-4)",
              borderLeft: diagnosis.div.kind === "error" ? "3px solid var(--danger)" : "3px solid var(--accent)",
              display: "flex",
              flexDirection: "column",
              gap: "var(--space-3)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-3)" }}>
              <div>
                {diagnosis.div.kind === "diverged" && (
                  <div style={{ fontSize: "14px", color: "var(--text)", fontWeight: 600 }}>
                    Your {problem.watch.join("/")} first differ from the correct solution here:{" "}
                    <span style={{ color: "var(--accent-hover)", fontFamily: "var(--font-mono)" }}>
                      {divergenceSummary}
                    </span>
                  </div>
                )}

                {diagnosis.div.kind === "error" && (
                  <div style={{ fontSize: "14px", color: "#fca5a5", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}>
                    <IconAlert size={16} />
                    <span>
                      {diagnosis.div.error?.etype || "Error"} at line {diagnosis.div.error?.line}: {diagnosis.div.error?.msg}
                    </span>
                  </div>
                )}

                {diagnosis.div.kind === "no-watch" && (
                  <div style={{ fontSize: "14px", color: "var(--text)", fontWeight: 600 }}>
                    Output mismatch on test #{diagnosis.testCase.index + 1}: expected{" "}
                    <span style={{ fontFamily: "var(--font-mono)", color: "var(--success)" }}>
                      {formatVal(diagnosis.testCase.expected)}
                    </span>
                    , got{" "}
                    <span style={{ fontFamily: "var(--font-mono)", color: "#fca5a5" }}>
                      {formatVal(diagnosis.testCase.actual)}
                    </span>
                    <span style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", fontWeight: 400, marginTop: "4px" }}>
                      {problem.watch.length > 0
                        ? `Tracked variables (${problem.watch.join(", ")}) were not found in your function.`
                        : "This problem compares final return values."}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                className="glass-control"
                style={{ padding: "4px", width: "26px", height: "26px" }}
                aria-label="Dismiss diagnosis banner"
              >
                <IconX size={14} />
              </button>
            </div>

            {diagnosis.div.kind === "diverged" && problem.watch.length > 0 && (
              <div
                style={{
                  maxWidth: "420px",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius)",
                  overflow: "hidden",
                  background: "var(--surface-0)",
                }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)", color: "var(--text-muted)", textAlign: "left" }}>
                      <th style={{ padding: "6px 10px" }}>Variable</th>
                      <th style={{ padding: "6px 10px" }}>Reference</th>
                      <th style={{ padding: "6px 10px" }}>Yours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {problem.watch.map((w) => (
                      <tr key={w} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "6px 10px", color: "var(--text-secondary)" }}>{w}</td>
                        <td style={{ padding: "6px 10px", color: "#34d399" }}>{formatVal(diagnosis.div.expected?.[w])}</td>
                        <td style={{ padding: "6px 10px", color: "#fca5a5" }}>{formatVal(diagnosis.div.actual?.[w])}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassPanel>
        )}

        {/* Main 2-Column Layout */}
        <div className="dsa-lab-grid">
          {/* Left: Statement + Code Panel */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <GlassPanel style={{ padding: "var(--space-4)" }}>
              <h1 style={{ fontSize: "18px", margin: "0 0 6px 0" }}>{problem.title}</h1>
              <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0 }}>{problem.statement}</p>
            </GlassPanel>

            <GlassPanel style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  {debugMode ? "Trace View" : "Your Code"}
                </span>
                {debugMode && trace.steps.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                    <button type="button" onClick={trace.prev} className="glass-control" style={{ padding: "4px 8px", fontSize: "12px" }}>
                      Back
                    </button>
                    <button type="button" onClick={trace.togglePlay} className="glass-control glass-btn-spark" style={{ padding: "4px 10px", fontSize: "12px" }}>
                      {trace.playing ? "Pause" : "Play"}
                    </button>
                    <button type="button" onClick={trace.next} className="glass-control" style={{ padding: "4px 8px", fontSize: "12px" }}>
                      Next
                    </button>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                      {trace.index + 1}/{trace.steps.length}
                    </span>
                  </div>
                )}
              </div>

              {!debugMode ? (
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  rows={15}
                  spellCheck={false}
                  aria-label="Challenge Python editor"
                  style={{
                    width: "100%",
                    padding: "var(--space-3)",
                    background: "var(--surface-0)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    color: "var(--text)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "13px",
                    lineHeight: 1.6,
                    resize: "vertical",
                    outline: "none",
                  }}
                />
              ) : (
                <div
                  style={{
                    background: "var(--surface-0)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    padding: "var(--space-2) 0",
                    overflowX: "auto",
                    fontFamily: "var(--font-mono)",
                    fontSize: "13px",
                    lineHeight: 1.65,
                  }}
                >
                  {codeLines.map((lineText, idx) => {
                    const lineNo = idx + 1;
                    const isActive = lineNo === activeLine;
                    const isErr = isActive && trace.current?.event === "error";
                    return (
                      <div
                        key={lineNo}
                        style={{
                          display: "flex",
                          padding: "0 var(--space-3)",
                          background: isErr ? "var(--danger-soft)" : isActive ? "var(--accent-soft)" : "transparent",
                          borderLeft: isErr ? "3px solid var(--danger)" : isActive ? "3px solid var(--accent)" : "3px solid transparent",
                        }}
                      >
                        <span style={{ width: "30px", flexShrink: 0, color: "var(--text-muted)", textAlign: "right", paddingRight: "10px" }}>
                          {lineNo}
                        </span>
                        <span style={{ whiteSpace: "pre", color: isActive ? "var(--text)" : "var(--text-secondary)" }}>
                          {lineText || " "}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassPanel>
          </div>

          {/* Right: 3D Viewport (when debugging) + Test Results */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            {debugMode && <TraceViewport trace={trace} activeLineText={activeLineText} />}

            {firstFailingTest && (
              <HintLadder
                key={`${problem.id}-${firstFailingTest.index}-${results?.length}`}
                steps={firstFailingTest.steps}
                sourceCode={code}
                problemTitle={problem.title}
                statement={problem.statement}
                testResult={firstFailingTest}
                divergence={diagnosis?.div || null}
                onHintRevealed={(count) => {
                  setHintsUsed(count);
                  updateLatestAttemptHints(problem.id, count);
                }}
              />
            )}

            {allPassed && (
              <GlassPanel
                className="quiz-correct-pop"
                style={{
                  padding: "var(--space-4)",
                  borderLeft: "3px solid var(--success)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "var(--space-3)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                  <span style={{ color: "var(--success)", display: "flex" }}>
                    <IconCheck size={18} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "15px", color: "var(--text)" }}>
                      All {results.length} tests passed!
                    </div>
                    <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                      Clean solution — try another challenge or measure your runtime growth.
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                  {problem.bench && (
                    <button
                      type="button"
                      onClick={() => setShowComplexity((s) => !s)}
                      className="glass-control glass-btn-spark"
                      style={{ padding: "6px 12px", fontSize: "12px" }}
                    >
                      {showComplexity ? "Hide complexity" : "Measure my complexity"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleMakeNotes}
                    disabled={makingNotes}
                    className="glass-control glass-btn-primary"
                    style={{ padding: "6px 12px", fontSize: "12px", opacity: makingNotes ? 0.65 : 1 }}
                  >
                    {makingNotes ? "Building notes..." : "Make notes"}
                  </button>
                </div>
              </GlassPanel>
            )}

            {allPassed && showComplexity && problem.bench && (
              <ComplexityLab
                key={`chal-cplx-${problem.id}`}
                code={code}
                bench={problem.bench}
                label="Your solution"
                compareOptions={DSA_SAMPLES.filter((s) => Boolean(s.bench))}
              />
            )}

            <GlassPanel style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)" }}>
                <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>
                  Test Cases ({problem.tests.length})
                </span>

                {firstFailingTest && (
                  <button
                    type="button"
                    onClick={handleWhereWrong}
                    disabled={diagnosing}
                    className="glass-control glass-btn-spark"
                    style={{ padding: "6px 12px", fontSize: "12px" }}
                  >
                    {diagnosing ? "Tracing..." : "Where did I go wrong?"}
                  </button>
                )}
              </div>

              {!results ? (
                <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                  Click &ldquo;Check my code&rdquo; to run all {problem.tests.length} test cases in the browser.
                </p>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
                  {results.map((r) => {
                    const isPass = r.status === "pass";
                    return (
                      <div
                        key={r.index}
                        style={{
                          padding: "8px 12px",
                          borderRadius: "var(--radius)",
                          background: "var(--surface-0)",
                          border: isPass ? "1px solid var(--border)" : "1px solid rgba(239, 68, 68, 0.35)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "4px",
                          fontFamily: "var(--font-mono)",
                          fontSize: "12px",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span style={{ color: "var(--text-secondary)" }}>
                            #{r.index + 1} {problem.functionName}({r.args.map(formatVal).join(", ")})
                          </span>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              fontWeight: 600,
                              color: isPass ? "#34d399" : "#f87171",
                            }}
                          >
                            {isPass ? <IconCheck size={12} /> : <IconX size={12} />}
                            <span>{r.status.toUpperCase()}</span>
                          </span>
                        </div>
                        {!isPass && (
                          <div style={{ color: "var(--text-muted)", fontSize: "11px" }}>
                            expected: {formatVal(r.expected)} | actual:{" "}
                            {r.error ? `${r.error.etype || r.status}: ${r.error.msg}` : formatVal(r.actual)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </GlassPanel>
          </div>
        </div>
      </main>
    </div>
  );
}
