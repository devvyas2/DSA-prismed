import React, { useEffect, useMemo, useRef, useState } from "react";
import GlassPanel from "../../../shared/GlassPanel";
import { IconHelp, IconRotate } from "../../../shared/Icons";
import { createArrayScene, getNumericArrays } from "../scenes/arrayScene";
import { createStackScene } from "../scenes/stackScene";
import { createThreeHost } from "../scenes/threeHost";

function detectRecursion(steps) {
  if (!Array.isArray(steps) || steps.length === 0) return false;
  const maxDepthByFunc = new Map();
  for (const s of steps) {
    if (s.event === "call" && s.func && s.func !== "<module>") {
      const prev = maxDepthByFunc.get(s.func) || 0;
      if (s.depth > prev) maxDepthByFunc.set(s.func, s.depth);
      if (s.depth > 2) return true;
    }
  }
  return false;
}

function summarizeChange(current, previous) {
  if (!current) return "Run a sample to view the 3D state.";
  if (current.event === "error") {
    return `${current.etype || "Error"} at line ${current.line}: ${current.msg}`;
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

export default function TraceViewport({ trace, activeLineText = "" }) {
  const containerRef = useRef(null);
  const hostRef = useRef(null);
  const sceneCtrlRef = useRef(null);

  const steps = trace?.steps;
  const current = trace?.current || null;
  const previous = trace?.previous || null;
  const stack = trace?.stack;
  const vars = current?.vars;

  const hasRecursion = useMemo(() => detectRecursion(steps || []), [steps]);
  const [activeTab, setActiveTab] = useState("array");
  const [selectedArrayName, setSelectedArrayName] = useState("");
  const [showLegend, setShowLegend] = useState(false);

  const numericArrays = useMemo(() => getNumericArrays(vars || {}), [vars]);

  // Auto-select tab when a new trace loads
  useEffect(() => {
    if (steps && steps.length > 0) {
      setActiveTab(hasRecursion ? "stack" : "array");
    }
  }, [steps, hasRecursion]);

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

    const ctrl = activeTab === "stack" ? createStackScene() : createArrayScene();
    host.scene.add(ctrl.group);
    sceneCtrlRef.current = ctrl;

    ctrl.update({
      current,
      previous,
      stack: stack || [],
      vars: vars || {},
      selectedArrayName,
      activeLineText,
    });
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Push trace updates into the active scene
  useEffect(() => {
    if (!sceneCtrlRef.current) return;
    sceneCtrlRef.current.update({
      current,
      previous,
      stack: stack || [],
      vars: vars || {},
      selectedArrayName,
      activeLineText,
    });
  }, [current, previous, stack, vars, selectedArrayName, activeLineText]);

  const handleResetCamera = () => {
    hostRef.current?.resetCamera();
  };

  const caption = useMemo(() => summarizeChange(current, previous), [current, previous]);

  return (
    <GlassPanel
      style={{
        padding: "var(--space-3)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
      }}
    >
      {/* Top Bar: Tabs + Array Selector + Reset & Legend */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-2)",
        }}
      >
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
            title="Pointer color legend"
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
    </GlassPanel>
  );
}
