import React, { useEffect, useMemo, useRef, useState } from "react";
import GlassPanel from "../../../shared/GlassPanel";
import { IconHelp, IconRotate } from "../../../shared/Icons";
import { createArrayScene, getNumericArrays } from "../scenes/arrayScene";
import { createStackScene } from "../scenes/stackScene";
import { createRecursionTreeScene, getRepeatPaletteHex, MAX_TREE_NODES } from "../scenes/RecursionTreeScene";
import { createThreeHost } from "../scenes/threeHost";
import { buildCallTree } from "../trace/buildCallTree";

function detectAutoTab(callTree) {
  if (!callTree || callTree.totalCalls === 0) return "array";
  if (callTree.maxChildren >= 2) return "tree";
  // Linear recursion: a function calls another/itself with depth > 1 (at least 2 calls)
  if (callTree.totalCalls >= 2) return "stack";
  return "array";
}

function formatCallShort(func, vars) {
  const vals = Object.values(vars || {})
    .filter((v) => typeof v === "number" || typeof v === "string" || typeof v === "boolean")
    .slice(0, 2)
    .map((v) => JSON.stringify(v));
  return `${func}(${vals.join(", ")})`;
}

function summarizeChange(current, previous, activeTab) {
  if (!current) return "Run a sample to view the 3D state.";
  if (current.event === "error") {
    return `${current.etype || "Error"} at line ${current.line}: ${current.msg}`;
  }

  if (activeTab === "tree") {
    if (current.event === "call" && current.func !== "<module>") {
      return `Call ${formatCallShort(current.func, current.vars)}`;
    }
    if (current.event === "return" && current.func !== "<module>") {
      return `${formatCallShort(current.func, current.vars)} returned ${JSON.stringify(current.ret)}`;
    }
  }

  if (current.event === "return" && current.func !== "<module>") {
    return `${current.func}() returned ${JSON.stringify(current.ret)}`;
  }

  const curVars = current.vars || {};
  const prevVars = previous?.vars || {};
  const diffs = [];

  for (const [k, val] of Object.entries(curVars)) {
    const curStr = JSON.stringify(val);
    if (!(k in prevVars)) {
      diffs.push(`${k} = ${Array.isArray(val) ? `[${val.length} items]` : curStr}`);
    } else {
      const prevStr = JSON.stringify(prevVars[k]);
      if (curStr !== prevStr) {
        if (Array.isArray(val)) {
          diffs.push(`${k} updated`);
        } else {
          diffs.push(`${k}: ${prevStr} -> ${curStr}`);
        }
      }
    }
  }

  if (diffs.length > 0) return diffs.slice(0, 3).join(" • ");
  if (current.event === "call" && current.func !== "<module>") {
    return `Entered ${current.func}()`;
  }
  return `Line ${current.line} (${current.func === "<module>" ? "module" : current.func})`;
}

export default function TraceViewport({ trace, activeLineText = "", forcedTab = null, title = null }) {
  const containerRef = useRef(null);
  const hostRef = useRef(null);
  const sceneCtrlRef = useRef(null);

  const steps = trace?.steps;
  const stepIndex = trace?.index ?? 0;
  const current = trace?.current || null;
  const previous = trace?.previous || null;
  const stack = trace?.stack;
  const vars = current?.vars;

  const callTree = useMemo(() => buildCallTree(steps || []), [steps]);
  const autoTab = useMemo(() => detectAutoTab(callTree), [callTree]);
  const [activeTab, setActiveTab] = useState(forcedTab || "array");
  const [selectedArrayName, setSelectedArrayName] = useState("");
  const [mergeRepeats, setMergeRepeats] = useState(false);
  const [showLegend, setShowLegend] = useState(false);

  const numericArrays = useMemo(() => getNumericArrays(vars || {}), [vars]);

  const repeatedEntries = useMemo(
    () =>
      Object.entries(callTree.keyCounts)
        .filter(([, count]) => count > 1)
        .sort((a, b) => b[1] - a[1]),
    [callTree.keyCounts]
  );
  const repeatedKeys = useMemo(() => repeatedEntries.map(([k]) => k), [repeatedEntries]);

  // Auto-select tab when a new trace loads
  useEffect(() => {
    if (forcedTab) {
      setActiveTab(forcedTab);
      return;
    }
    if (steps && steps.length > 0) {
      setActiveTab(autoTab);
      setMergeRepeats(false);
    }
  }, [steps, autoTab, forcedTab]);

  // Keep selected array name valid
  useEffect(() => {
    if (numericArrays.length > 0 && !numericArrays.some((a) => a.name === selectedArrayName)) {
      setSelectedArrayName(numericArrays[0].name);
    }
  }, [numericArrays, selectedArrayName]);

  // Initialize shared Three.js host once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const host = createThreeHost(container);
    hostRef.current = host;
    host.startLoop((dt) => {
      if (sceneCtrlRef.current?.tick) {
        sceneCtrlRef.current.tick(dt);
      }
    });

    return () => {
      if (sceneCtrlRef.current) {
        host.scene.remove(sceneCtrlRef.current.group);
        sceneCtrlRef.current.dispose();
        sceneCtrlRef.current = null;
      }
      host.dispose();
      hostRef.current = null;
    };
  }, []);

  // Swap active scene factory when activeTab changes
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (sceneCtrlRef.current) {
      host.scene.remove(sceneCtrlRef.current.group);
      sceneCtrlRef.current.dispose();
      sceneCtrlRef.current = null;
    }

    const ctrl =
      activeTab === "tree"
        ? createRecursionTreeScene()
        : activeTab === "stack"
        ? createStackScene()
        : createArrayScene();

    host.scene.add(ctrl.group);
    sceneCtrlRef.current = ctrl;

    ctrl.update({
      steps: steps || [],
      stepIndex,
      current,
      previous,
      stack: stack || [],
      vars: vars || {},
      selectedArrayName,
      activeLineText,
      mergeRepeats,
    });
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Push trace updates into the active scene
  useEffect(() => {
    if (!sceneCtrlRef.current) return;
    sceneCtrlRef.current.update({
      steps: steps || [],
      stepIndex,
      current,
      previous,
      stack: stack || [],
      vars: vars || {},
      selectedArrayName,
      activeLineText,
      mergeRepeats,
    });
  }, [steps, stepIndex, current, previous, stack, vars, selectedArrayName, activeLineText, mergeRepeats]);

  const handleResetCamera = () => {
    hostRef.current?.resetCamera();
  };

  const caption = useMemo(
    () => summarizeChange(current, previous, activeTab),
    [current, previous, activeTab]
  );

  return (
    <GlassPanel
      style={{
        padding: "var(--space-3)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
      }}
    >
      {/* Top Bar: Tabs (or Title) + Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-2)",
        }}
      >
        {title ? (
          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text)" }}>{title}</span>
        ) : (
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
              { id: "array", label: "Array" },
              { id: "stack", label: "Stack" },
              { id: "tree", label: "Tree" },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="glass-control"
                  style={{
                    padding: "4px 12px",
                    fontSize: "12px",
                    fontWeight: isActive ? 600 : 500,
                    background: isActive ? "var(--accent-soft)" : "transparent",
                    color: isActive ? "var(--accent-hover)" : "var(--text-muted)",
                    border: "none",
                    borderRadius: "8px",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          {activeTab === "array" && numericArrays.length > 1 && (
            <select
              value={selectedArrayName}
              onChange={(e) => setSelectedArrayName(e.target.value)}
              aria-label="Choose array variable"
              style={{
                padding: "4px 8px",
                background: "var(--surface-0)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                color: "var(--text)",
                fontSize: "12px",
                fontFamily: "var(--font-mono)",
              }}
            >
              {numericArrays.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name}
                </option>
              ))}
            </select>
          )}

          {activeTab === "tree" && (
            <button
              type="button"
              onClick={() => setMergeRepeats((m) => !m)}
              className="glass-control"
              style={{
                padding: "4px 10px",
                fontSize: "11px",
                background: mergeRepeats ? "var(--accent-soft)" : "var(--surface-2)",
                borderColor: mergeRepeats ? "var(--accent)" : "var(--border)",
                color: mergeRepeats ? "var(--accent-hover)" : "var(--text-secondary)",
              }}
            >
              {mergeRepeats ? "Split tree" : "Merge repeats"}
            </button>
          )}

          <button
            type="button"
            onClick={handleResetCamera}
            className="glass-control"
            style={{ padding: "4px 8px", fontSize: "11px", color: "var(--text-muted)" }}
            title="Reset camera"
          >
            <IconRotate size={12} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className="glass-control"
            style={{
              padding: "4px 8px",
              fontSize: "11px",
              color: showLegend ? "var(--accent-hover)" : "var(--text-muted)",
              borderColor: showLegend ? "var(--accent)" : "var(--border)",
            }}
            title="Color legend"
          >
            <IconHelp size={12} />
            <span>Legend</span>
          </button>
        </div>
      </div>

      {/* Legend Popover */}
      {showLegend && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--space-3)",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--surface-0)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            fontSize: "11px",
            color: "var(--text-secondary)",
          }}
        >
          {activeTab === "tree" ? (
            <>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f59e0b" }} />
                active / unreturned
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
                returned
              </span>
              {repeatedEntries.map(([key, count]) => {
                const hex = getRepeatPaletteHex(key, repeatedKeys);
                const colorCss = `#${(hex ?? 0xf59e0b).toString(16).padStart(6, "0")}`;
                return (
                  <span key={key} style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontFamily: "var(--font-mono)" }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: colorCss }} />
                    {key} x{count}
                  </span>
                );
              })}
            </>
          ) : (
            <>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#06b6d4" }} />
                lo / left / i
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f59e0b" }} />
                mid / curr / active
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#10b981" }} />
                hi / right / j
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} />
                out of range / error
              </span>
            </>
          )}
        </div>
      )}

      {/* 3D Canvas Container */}
      <div
        ref={containerRef}
        style={{
          position: "relative",
          width: "100%",
          height: "clamp(240px, 34vh, 320px)",
          background: "var(--surface-0)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          overflow: "hidden",
        }}
      />

      {/* Cap & declutter hint for large trees */}
      {activeTab === "tree" && (callTree.totalCalls > MAX_TREE_NODES || (callTree.totalCalls > 20 && !mergeRepeats)) && (
        <div style={{ fontSize: "11px", color: "var(--accent-hover)" }}>
          {callTree.totalCalls > MAX_TREE_NODES
            ? `Showing first ${MAX_TREE_NODES} calls (${callTree.totalCalls} total) — click "Merge repeats" to collapse into ${callTree.uniqueSubproblems} unique subproblems.`
            : "Showing active path labels to keep the tree readable — click \"Merge repeats\" to view all unique subproblems."}
        </div>
      )}

      {/* One-line "what changed" caption */}
      <div
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: "12px",
          color: current?.event === "error" ? "#fca5a5" : "var(--text-secondary)",
          padding: "2px var(--space-1)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
        title={caption}
      >
        {caption}
      </div>

      {/* Tree Stats Card */}
      {activeTab === "tree" && callTree.totalCalls > 0 && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-2)",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--surface-0)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            fontSize: "12px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-3)", fontFamily: "var(--font-mono)" }}>
            <span>
              <strong style={{ color: "var(--text)" }}>{callTree.totalCalls}</strong>{" "}
              <span style={{ color: "var(--text-muted)" }}>calls</span>
            </span>
            <span>
              <strong style={{ color: "var(--accent-secondary)" }}>{callTree.uniqueSubproblems}</strong>{" "}
              <span style={{ color: "var(--text-muted)" }}>unique</span>
            </span>
            <span>
              <strong style={{ color: "var(--accent-hover)" }}>{callTree.repeatedCalls}</strong>{" "}
              <span style={{ color: "var(--text-muted)" }}>repeated</span>
            </span>
          </div>
          <span style={{ color: "var(--text-secondary)" }}>
            {callTree.repeatPercent}% of these calls repeat work.
          </span>
        </div>
      )}
    </GlassPanel>
  );
}
