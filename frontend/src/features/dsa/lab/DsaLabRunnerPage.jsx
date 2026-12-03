import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import { IconAlert } from "../../../shared/Icons";
import { DSA_SAMPLES } from "./samples";
import { useTrace } from "./useTrace";
import TraceViewport from "./TraceViewport";
import { runTrace } from "../tracer/runTrace";
import { buildCallTree } from "../trace/buildCallTree";
import { usePredict } from "../predict/usePredict";
import PredictCard from "../predict/PredictCard";
import { useLoyalty } from "../../../shared/LoyaltyContext";
import DryRunTable from "../dryrun/DryRunTable";
import HintLadder from "../hints/HintLadder";
import ComplexityLab from "../complexity/ComplexityLab";
import { createNoteFromRun } from "../notes/notesStore";

function formatVal(v) {
  if (v === undefined) return "undefined";
  if (typeof v === "string") return JSON.stringify(v);
  return JSON.stringify(v);
}

export default function DsaLabRunnerPage() {
  const [searchParams] = useSearchParams();
  const initialSample = (() => {
    const q = searchParams.get("sample");
    return DSA_SAMPLES.find((s) => s.id === q) || DSA_SAMPLES[0];
  })();
  const [sampleId, setSampleId] = useState(initialSample.id);
  const [code, setCode] = useState(initialSample.code);
  const [isEditing, setIsEditing] = useState(true);
  const [compareMode, setCompareMode] = useState(false);
  const [memoSteps, setMemoSteps] = useState([]);
  const [comparing, setComparing] = useState(false);
  const [predictMaxIndex, setPredictMaxIndex] = useState(null);
  const [lastEarnedXp, setLastEarnedXp] = useState(0);
  const [stateTab, setStateTab] = useState("variables"); // "variables", "table", "complexity"
  const [makingNotes, setMakingNotes] = useState(false);
  const navigate = useNavigate();

  const { triggerReward } = useLoyalty();
  const trace = useTrace({ maxIndex: predictMaxIndex });
  const {
    steps,
    index,
    playing,
    speed,
    current,
    previous,
    stack,
    loading,
    runError,
    run,
    next,
    prev,
    seek,
    togglePlay,
    setPlaying,
    setSpeed,
    reset,
  } = trace;

  const predict = usePredict({
    steps,
    sourceCode: code,
    sampleId,
    currentIndex: index,
    onAwardXp: (amount, key) => {
      setLastEarnedXp(amount);
      triggerReward("dsa_predict", key, amount);
    },
  });

  useEffect(() => {
    setPredictMaxIndex(predict.maxIndex);
  }, [predict.maxIndex]);

  const hasTrace = steps.length > 0 && !isEditing;

  // Highlight the line of the PREVIOUS step (since tracer fires before a line runs),
  // or the crashing line on an error step.
  const activeLine = useMemo(() => {
    if (!hasTrace || !current) return null;
    if (current.event === "error") return current.line || previous?.line || null;
    return previous?.line || null;
  }, [hasTrace, current, previous]);

  const codeLines = useMemo(() => code.replace(/\r\n/g, "\n").split("\n"), [code]);
  const activeLineText = activeLine ? codeLines[activeLine - 1] || "" : "";
  const pendingLine = predict.enabled && predict.pending ? steps[predict.pending.atIndex]?.line || null : null;

  const handleSelectSample = (id) => {
    const sample = DSA_SAMPLES.find((s) => s.id === id);
    if (!sample) return;
    setSampleId(id);
    setCode(sample.code);
    setIsEditing(true);
    setCompareMode(false);
    setMemoSteps([]);
    if (stateTab === "complexity" && !sample.bench) {
      setStateTab("variables");
    }
    reset();
  };

  const handleRun = async () => {
    setCompareMode(false);
    setMemoSteps([]);
    const result = await run(code);
    if (result && result.length > 0) {
      setIsEditing(false);
    }
  };

  const handleCompareMemo = async () => {
    const naive = DSA_SAMPLES.find((s) => s.id === "fibonacci-naive");
    const memo = DSA_SAMPLES.find((s) => s.id === "fibonacci-memo");
    if (!naive || !memo) return;
    setComparing(true);
    try {
      const [naiveResult, memoResult] = await Promise.all([
        run(naive.code),
        runTrace(memo.code),
      ]);
      if (naiveResult.length > 0) {
        setCode(naive.code);
        setIsEditing(false);
        setMemoSteps(memoResult);
        setCompareMode(true);
      }
    } finally {
      setComparing(false);
    }
  };

  const handleEditMode = () => {
    setCompareMode(false);
    setMemoSteps([]);
    reset();
    setIsEditing(true);
  };

  const handleMakeNotes = async () => {
    if (!hasTrace || makingNotes) return;
    setMakingNotes(true);
    try {
      const note = await createNoteFromRun({
        title: activeSample?.name || "Custom Algorithm",
        code,
        steps,
        bench: activeSample?.bench || null,
      });
      navigate(`/dsa/notes/${note.id}`);
    } finally {
      setMakingNotes(false);
    }
  };

  // Keyboard shortcuts: Left / Right arrows, Space (when not inside input/textarea/select)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!hasTrace) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "textarea" || tag === "input" || tag === "select") return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        prev();
      } else if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasTrace, next, prev, togglePlay]);

  const varEntries = useMemo(() => {
    if (!current?.vars) return [];
    return Object.entries(current.vars);
  }, [current]);

  const speedLabel = useMemo(() => {
    const mult = (450 / speed).toFixed(1);
    return `${mult}x`;
  }, [speed]);

  const memoTrace = useMemo(() => {
    if (!compareMode || memoSteps.length === 0) return null;
    const clampedIdx = Math.min(index, memoSteps.length - 1);
    return {
      steps: memoSteps,
      index: clampedIdx,
      current: memoSteps[clampedIdx] || null,
      previous: clampedIdx > 0 ? memoSteps[clampedIdx - 1] : null,
      stack: [],
    };
  }, [compareMode, memoSteps, index]);

  const activeSample = useMemo(
    () => DSA_SAMPLES.find((s) => s.id === sampleId) || null,
    [sampleId]
  );
  const benchSamples = useMemo(
    () => DSA_SAMPLES.filter((s) => Boolean(s.bench) && s.id !== sampleId),
    [sampleId]
  );
  const naiveCallsCount = useMemo(() => buildCallTree(steps).totalCalls, [steps]);
  const hasTraceError = useMemo(() => steps.some((s) => s.event === "error"), [steps]);
  const memoCallsCount = useMemo(() => buildCallTree(memoSteps).totalCalls, [memoSteps]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/dsa" backLabel="DSA Lab" title="Step Player" />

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
        {/* Top Toolbar */}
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
          {/* Left: Sample Picker + Run / Edit */}
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-2)" }}>
            <select
              value={sampleId}
              onChange={(e) => handleSelectSample(e.target.value)}
              aria-label="Choose algorithm sample"
              style={{
                padding: "7px 12px",
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                color: "var(--text)",
                fontSize: "13px",
                fontFamily: "var(--font-ui)",
                cursor: "pointer",
              }}
            >
              {DSA_SAMPLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRun}
              disabled={loading}
              className="glass-control glass-btn-primary"
              style={{
                padding: "7px 16px",
                fontSize: "13px",
                opacity: loading ? 0.65 : 1,
              }}
            >
              {loading ? "Loading..." : "Run"}
            </button>

            {sampleId === "fibonacci-naive" && (
              <button
                type="button"
                onClick={handleCompareMemo}
                disabled={loading || comparing}
                className="glass-control glass-btn-spark"
                style={{
                  padding: "7px 12px",
                  fontSize: "12px",
                  opacity: loading || comparing ? 0.65 : 1,
                }}
              >
                {comparing ? "Comparing..." : "Compare with memo"}
              </button>
            )}

            <button
              type="button"
              onClick={() => predict.setEnabled((e) => !e)}
              className="glass-control"
              style={{
                padding: "7px 12px",
                fontSize: "12px",
                background: predict.enabled ? "var(--accent-secondary-soft)" : "var(--surface-2)",
                borderColor: predict.enabled ? "var(--accent-secondary)" : "var(--border)",
                color: predict.enabled ? "var(--accent-secondary)" : "var(--text-secondary)",
              }}
            >
              Predict mode: {predict.enabled ? "ON" : "OFF"}
            </button>

            {predict.enabled && (
              <select
                value={predict.level}
                onChange={(e) => predict.setLevel(e.target.value)}
                aria-label="Prediction question density"
                style={{
                  padding: "6px 10px",
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius)",
                  color: "var(--text)",
                  fontSize: "12px",
                }}
              >
                <option value="few">Few (5)</option>
                <option value="more">More (12)</option>
                <option value="all">All</option>
              </select>
            )}

            {hasTrace && (
              <button
                type="button"
                onClick={handleEditMode}
                className="glass-control"
                style={{ padding: "7px 12px", fontSize: "13px" }}
              >
                Edit
              </button>
            )}

            {hasTrace && (
              <button
                type="button"
                onClick={handleMakeNotes}
                disabled={makingNotes}
                className="glass-control glass-btn-spark"
                style={{ padding: "7px 12px", fontSize: "12px", opacity: makingNotes ? 0.65 : 1 }}
              >
                {makingNotes ? "Building notes..." : "Make notes"}
              </button>
            )}
          </div>

          {/* Center / Right: Playback Controls + Scrubber */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "var(--space-2)",
              flex: "1 1 420px",
              justifyContent: "flex-end",
            }}
          >
            <button
              type="button"
              onClick={prev}
              disabled={!hasTrace || index === 0}
              className="glass-control"
              style={{ padding: "6px 10px", fontSize: "13px", opacity: !hasTrace || index === 0 ? 0.45 : 1 }}
              title="Step back (Left arrow)"
            >
              Back
            </button>

            <button
              type="button"
              onClick={togglePlay}
              disabled={!hasTrace || steps.length <= 1}
              className="glass-control glass-btn-spark"
              style={{ padding: "6px 14px", fontSize: "13px", opacity: !hasTrace || steps.length <= 1 ? 0.45 : 1 }}
              title="Play / Pause (Space)"
            >
              {playing ? "Pause" : "Play"}
            </button>

            <button
              type="button"
              onClick={next}
              disabled={!hasTrace || index >= steps.length - 1}
              className="glass-control"
              style={{
                padding: "6px 10px",
                fontSize: "13px",
                opacity: !hasTrace || index >= steps.length - 1 ? 0.45 : 1,
              }}
              title="Step forward (Right arrow)"
            >
              Next
            </button>

            <input
              type="range"
              min={0}
              max={Math.max(0, steps.length - 1)}
              value={hasTrace ? index : 0}
              disabled={!hasTrace}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Step scrubber"
              style={{
                flex: "1 1 140px",
                maxWidth: "240px",
                accentColor: "var(--accent)",
                cursor: hasTrace ? "pointer" : "not-allowed",
              }}
            />

            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                color: "var(--text-secondary)",
                minWidth: "88px",
                textAlign: "right",
              }}
            >
              {hasTrace ? `Step ${index + 1} / ${steps.length}` : "Step 0 / 0"}
            </span>

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12px",
                color: "var(--text-muted)",
                marginLeft: "var(--space-2)",
              }}
            >
              <span>Speed</span>
              <input
                type="range"
                min={100}
                max={900}
                step={50}
                value={1000 - speed}
                onChange={(e) => setSpeed(1000 - Number(e.target.value))}
                aria-label="Playback speed"
                style={{ width: "72px", accentColor: "var(--accent)", cursor: "pointer" }}
              />
              <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", minWidth: "32px" }}>
                {speedLabel}
              </span>
            </label>
          </div>
        </GlassPanel>

        {runError && (
          <GlassPanel
            style={{
              padding: "var(--space-3) var(--space-4)",
              borderLeft: "3px solid var(--danger)",
              color: "#fca5a5",
              fontSize: "14px",
            }}
          >
            {runError}
          </GlassPanel>
        )}

        {/* Memoization Side-by-Side Comparison */}
        {compareMode && hasTrace && memoTrace && (
          <GlassPanel style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)" }}>
              <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text)" }}>
                Memoization Comparison
              </span>
              <span style={{ fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--accent-hover)" }}>
                {naiveCallsCount} calls vs {memoCallsCount} calls
              </span>
            </div>

            {/* Simple Comparison Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "70px", color: "var(--text-muted)" }}>Naive</span>
                <div style={{ flex: 1, height: "8px", background: "var(--surface-0)", borderRadius: "4px", overflow: "hidden" }}>
                  <div style={{ width: "100%", height: "100%", background: "#f59e0b" }} />
                </div>
                <span style={{ width: "56px", textAlign: "right", color: "var(--text)" }}>{naiveCallsCount}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "70px", color: "var(--text-muted)" }}>Memo</span>
                <div style={{ flex: 1, height: "8px", background: "var(--surface-0)", borderRadius: "4px", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${naiveCallsCount > 0 ? Math.round((memoCallsCount / naiveCallsCount) * 100) : 0}%`,
                      height: "100%",
                      background: "#10b981",
                    }}
                  />
                </div>
                <span style={{ width: "56px", textAlign: "right", color: "#34d399" }}>{memoCallsCount}</span>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: "var(--space-3)",
              }}
            >
              <TraceViewport trace={trace} forcedTab="calltree" title={`Naive (${naiveCallsCount} calls)`} />
              <TraceViewport trace={memoTrace} forcedTab="calltree" title={`Memoized (${memoCallsCount} calls)`} />
            </div>
          </GlassPanel>
        )}

        {/* Main 2-Column Workspace */}
        <div className="dsa-lab-grid">
          {/* Left: Code Panel */}
          <GlassPanel style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Python Source
              </span>
              {hasTrace && activeLine && (
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--accent)" }}>
                  Line {activeLine}
                </span>
              )}
            </div>

            {!hasTrace ? (
              <textarea
                value={code}
                onChange={(e) => setCode(e.target.value)}
                rows={16}
                spellCheck={false}
                aria-label="Python code editor"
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
                  const isPending = lineNo === pendingLine;
                  const isErrLine = isActive && current?.event === "error";

                  return (
                    <div
                      key={lineNo}
                      style={{
                        display: "flex",
                        padding: "0 var(--space-3)",
                        background: isErrLine
                          ? "var(--danger-soft)"
                          : isActive
                          ? "var(--accent-soft)"
                          : isPending
                          ? "var(--accent-secondary-soft)"
                          : "transparent",
                        borderLeft: isErrLine
                          ? "3px solid var(--danger)"
                          : isActive
                          ? "3px solid var(--accent)"
                          : isPending
                          ? "3px solid var(--accent-secondary)"
                          : "3px solid transparent",
                        outline: isPending ? "1px solid var(--accent-secondary)" : "none",
                      }}
                    >
                      <span
                        style={{
                          width: "32px",
                          flexShrink: 0,
                          color: isActive ? "var(--accent-hover)" : "var(--text-muted)",
                          userSelect: "none",
                          textAlign: "right",
                          paddingRight: "12px",
                        }}
                      >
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

          {/* Right: TraceViewport Slot + Predict Card + State Panel */}
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            <TraceViewport
              trace={trace}
              activeLineText={activeLineText}
              pendingLineText={trace.current?.line ? codeLines[trace.current.line - 1] || "" : ""}
            />

            {hasTrace && hasTraceError && (
              <HintLadder
                key={`lab-${sampleId}-${steps.length}`}
                steps={steps}
                sourceCode={code}
                problemTitle={DSA_SAMPLES.find((s) => s.id === sampleId)?.name || "DSA Lab"}
              />
            )}

            {hasTrace && (
              <PredictCard
                predict={predict}
                lastEarnedXp={lastEarnedXp}
                onAnswer={(optIdx) => {
                  setLastEarnedXp(0);
                  predict.answer(optIdx, (targetIdx) => seek(targetIdx));
                }}
                onSkip={() => predict.skip((targetIdx) => seek(targetIdx))}
                onContinue={() => predict.continueRun(() => setPlaying(true))}
                onTurnOff={() => predict.setEnabled(false)}
                onReplayMissed={() => predict.replayMissed((targetIdx) => seek(targetIdx))}
                onRunAgain={() => {
                  predict.resetPredict();
                  seek(0);
                  setPlaying(true);
                }}
              />
            )}

            {/* Error Card (shown on error step) */}
            {hasTrace && current?.event === "error" && (
              <GlassPanel
                style={{
                  padding: "var(--space-4)",
                  borderLeft: "3px solid var(--danger)",
                  background: "var(--surface-1)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "var(--space-2)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "#f87171", fontWeight: 700, fontSize: "14px" }}>
                  <IconAlert size={16} />
                  <span>{current.etype || "Error"}</span>
                  {current.line > 0 && (
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", fontWeight: 500 }}>
                      at line {current.line}
                    </span>
                  )}
                </div>
                <div style={{ fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--text-secondary)" }}>
                  {current.msg}
                </div>
              </GlassPanel>
            )}

            {/* State Panel: Variables | Table Tabs + Call Stack */}
            <GlassPanel style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
              {/* Tab Bar: Variables | Table */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)" }}>
                <div
                  style={{
                    display: "inline-flex",
                    padding: "2px",
                    borderRadius: "var(--radius)",
                    background: "var(--surface-0)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {[
                    { id: "variables", label: "Variables" },
                    { id: "table", label: "Table" },
                    ...(activeSample?.bench ? [{ id: "complexity", label: "Complexity" }] : []),
                  ].map((t) => {
                    const active = stateTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setStateTab(t.id)}
                        className="glass-control"
                        style={{
                          padding: "4px 12px",
                          fontSize: "12px",
                          fontWeight: active ? 600 : 500,
                          background: active ? "var(--accent-soft)" : "transparent",
                          color: active ? "var(--accent-hover)" : "var(--text-muted)",
                          border: "none",
                          borderRadius: "8px",
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                {hasTrace && current && (
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
                    {current.func} • {current.event}
                  </span>
                )}
              </div>

              {stateTab === "complexity" && activeSample?.bench ? (
                <ComplexityLab
                  key={`cplx-${sampleId}`}
                  code={code}
                  bench={activeSample.bench}
                  label={activeSample.name}
                  compareOptions={benchSamples}
                />
              ) : stateTab === "table" ? (
                <DryRunTable
                  steps={steps}
                  sourceCode={code}
                  sampleName={DSA_SAMPLES.find((s) => s.id === sampleId)?.name || "Custom"}
                  currentIndex={index}
                  onSeek={seek}
                />
              ) : (
                <>
                  {/* Variables Table */}
                  <div>
                    {!hasTrace ? (
                      <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                        Click Run to inspect variables at each step.
                      </p>
                    ) : varEntries.length === 0 ? (
                      <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                        No local variables in this frame yet.
                      </p>
                    ) : (
                      <div
                        style={{
                          border: "1px solid var(--border)",
                          borderRadius: "var(--radius)",
                          overflow: "hidden",
                          background: "var(--surface-0)",
                        }}
                      >
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                          <tbody>
                            {varEntries.map(([name, val]) => {
                              const serialized = formatVal(val);
                              const prevSerialized = previous?.vars && name in previous.vars
                                ? formatVal(previous.vars[name])
                                : undefined;
                              const changed = previous !== null && serialized !== prevSerialized;

                              return (
                                <tr
                                  key={`${name}-${changed ? index : "s"}`}
                                  className={changed ? "var-flash" : ""}
                                  style={{ borderBottom: "1px solid var(--border)" }}
                                >
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      fontFamily: "var(--font-mono)",
                                      color: changed ? "var(--accent-hover)" : "var(--text-secondary)",
                                      fontWeight: changed ? 600 : 500,
                                      width: "32%",
                                      verticalAlign: "top",
                                    }}
                                  >
                                    {name}
                                  </td>
                                  <td
                                    style={{
                                      padding: "8px 12px",
                                      fontFamily: "var(--font-mono)",
                                      color: "var(--text)",
                                      wordBreak: "break-word",
                                    }}
                                  >
                                    {serialized}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Call Stack */}
                  <div>
                    <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "var(--space-2)" }}>
                      Call Stack
                    </div>

                    {!hasTrace || stack.length === 0 ? (
                      <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
                        Stack is empty.
                      </p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column-reverse", gap: "var(--space-2)" }}>
                        {stack.map((frame, i) => {
                          const isTop = i === stack.length - 1;
                          return (
                            <div
                              key={`${frame.func}-${frame.depth}-${i}`}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                padding: "8px 12px",
                                borderRadius: "var(--radius)",
                                background: isTop ? "var(--surface-2)" : "var(--surface-0)",
                                border: isTop ? "1px solid rgba(245, 158, 11, 0.35)" : "1px solid var(--border)",
                                fontFamily: "var(--font-mono)",
                                fontSize: "12px",
                              }}
                            >
                              <span style={{ color: isTop ? "var(--accent-hover)" : "var(--text-secondary)", fontWeight: isTop ? 600 : 500 }}>
                                {frame.func}()
                              </span>
                              <span style={{ color: "var(--text-muted)" }}>
                                {frame.returning ? `ret ${formatVal(frame.ret)}` : `line ${frame.line}`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </GlassPanel>
          </div>
        </div>
      </main>
    </div>
  );
}
