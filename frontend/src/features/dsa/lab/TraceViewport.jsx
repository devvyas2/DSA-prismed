import React, { useEffect, useMemo, useRef, useState } from "react";
import GlassPanel from "../../../shared/GlassPanel";
import { IconHelp, IconRotate } from "../../../shared/Icons";
import { createArrayScene, getNumericArrays } from "../scenes/arrayScene";
import { createStackScene } from "../scenes/stackScene";
import { createRecursionTreeScene, getRepeatPaletteHex, MAX_TREE_NODES } from "../scenes/RecursionTreeScene";
import { createLinkedListScene } from "../scenes/LinkedListScene";
import { createTreeScene } from "../scenes/TreeScene";
import { createGraphScene } from "../scenes/GraphScene";
import { createGridScene } from "../scenes/GridScene";
import { collectNodes, detectStructures, guessGraphRoles } from "../scenes/detect";
import { createThreeHost } from "../scenes/threeHost";
import { buildCallTree } from "../trace/buildCallTree";

function detectAutoTab(callTree, detectedStructures, hasNumericArrays) {
  if (detectedStructures?.some((d) => d.kind === "linkedlist")) return "linkedlist";
  if (detectedStructures?.some((d) => d.kind === "bintree" || d.kind === "tree")) return "tree";
  if (detectedStructures?.some((d) => d.kind === "graph")) return "graph";
  if (detectedStructures?.some((d) => d.kind === "grid")) return "grid";
  if (callTree && callTree.maxChildren >= 2) return "calltree";
  if (callTree && callTree.totalCalls >= 2) return "stack";
  if (hasNumericArrays) return "array";
  if (callTree && callTree.totalCalls >= 1) return "stack";
  return "array";
}

function formatCallShort(func, vars) {
  const vals = Object.values(vars || {})
    .filter((v) => typeof v === "number" || typeof v === "string" || typeof v === "boolean")
    .slice(0, 2)
    .map((v) => JSON.stringify(v));
  return `${func}(${vals.join(", ")})`;
}

function formatNodeRef(nodesMap, id) {
  if (id === null || id === undefined) return "None";
  const n = nodesMap.get(id);
  return n ? `node ${n.label}` : `node #${id}`;
}

function summarizeChange(current, previous, activeTab) {
  if (!current) return "Run a sample to view the 3D state.";
  if (current.event === "error") {
    return `${current.etype || "Error"} at line ${current.line}: ${current.msg}`;
  }

  if (activeTab === "calltree") {
    if (current.event === "call" && current.func !== "<module>") {
      return `Call ${formatCallShort(current.func, current.vars)}`;
    }
    if (current.event === "return" && current.func !== "<module>") {
      return `${formatCallShort(current.func, current.vars)} returned ${JSON.stringify(current.ret)}`;
    }
  }

  if (current.event === "return" && current.func !== "<module>") {
    const retVal =
      current.ret && typeof current.ret === "object" && current.ret.__id
        ? `node ${current.ret.val ?? current.ret.value ?? current.ret.__id}`
        : JSON.stringify(current.ret);
    return `${current.func}() returned ${retVal}`;
  }

  const curVars = current.vars || {};
  const prevVars = previous?.vars || {};
  const curCollected = collectNodes(curVars);
  const prevCollected = collectNodes(prevVars);
  const diffs = [];

  for (const [id, curNode] of curCollected.nodes.entries()) {
    const prevNode = prevCollected.nodes.get(id);
    if (!prevNode) continue;
    for (const attr of ["next", "prev", "left", "right"]) {
      if (attr in curNode && curNode[attr] !== prevNode[attr]) {
        diffs.push(
          `node ${curNode.label}.${attr} now points to ${formatNodeRef(curCollected.nodes, curNode[attr])}`
        );
      }
    }
  }

  for (const [k, val] of Object.entries(curVars)) {
    const isNodeVal = val && typeof val === "object" && !Array.isArray(val) && typeof val.__id === "number";
    const prevVal = prevVars[k];
    const wasNodeVal =
      prevVal && typeof prevVal === "object" && !Array.isArray(prevVal) && typeof prevVal.__id === "number";

    if (isNodeVal || wasNodeVal) {
      const curId = isNodeVal ? val.__id : null;
      const prevId = wasNodeVal ? prevVal.__id : null;
      if (!(k in prevVars)) {
        diffs.push(`${k}: ${formatNodeRef(curCollected.nodes, curId)}`);
      } else if (curId !== prevId) {
        const fromStr = wasNodeVal ? formatNodeRef(prevCollected.nodes, prevId) : JSON.stringify(prevVal);
        const toStr = isNodeVal ? formatNodeRef(curCollected.nodes, curId) : JSON.stringify(val);
        diffs.push(`${k}: ${fromStr} -> ${toStr}`);
      }
      continue;
    }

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

export default function TraceViewport({
  trace,
  activeLineText = "",
  pendingLineText = "",
  forcedTab = null,
  title = null,
}) {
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
  const detectedStructures = useMemo(() => detectStructures(steps || []), [steps]);
  const graphStruct = useMemo(
    () => detectedStructures.find((d) => d.kind === "graph") || null,
    [detectedStructures]
  );
  const guessedRoles = useMemo(
    () => guessGraphRoles(steps || [], graphStruct?.varNames || []),
    [steps, graphStruct]
  );
  const rolesStorageKey = useMemo(() => {
    const sig = [
      ...(graphStruct?.varNames || []),
      ...guessedRoles.candidates.slice(0, 8),
    ].join(",");
    return sig ? `dsa.graphRoles.${sig}` : "";
  }, [graphStruct, guessedRoles.candidates]);

  const [roleOverrides, setRoleOverrides] = useState({});
  const [showRolesPanel, setShowRolesPanel] = useState(false);
  const [showDependencies, setShowDependencies] = useState(true);

  useEffect(() => {
    if (!rolesStorageKey) {
      setRoleOverrides({});
      return;
    }
    try {
      const raw = window.localStorage.getItem(rolesStorageKey);
      setRoleOverrides(raw ? JSON.parse(raw) : {});
    } catch {
      setRoleOverrides({});
    }
  }, [rolesStorageKey]);

  const effectiveGraphRoles = useMemo(
    () => ({
      visited: roleOverrides.visited ?? guessedRoles.visited,
      frontier: roleOverrides.frontier ?? guessedRoles.frontier,
      current: roleOverrides.current ?? guessedRoles.current,
      extra: roleOverrides.extra ?? guessedRoles.extra,
    }),
    [roleOverrides, guessedRoles]
  );

  const updateRoleOverride = (roleKey, value) => {
    setRoleOverrides((prev) => {
      const next = { ...prev, [roleKey]: value };
      if (rolesStorageKey) {
        try {
          window.localStorage.setItem(rolesStorageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const hasAnyNumericArray = useMemo(
    () => (steps || []).some((s) => getNumericArrays(s?.vars || {}).length > 0),
    [steps]
  );
  const hasStack = useMemo(
    () => callTree.totalCalls >= 1 || (steps || []).some((s) => (s?.depth || 0) > 1),
    [callTree.totalCalls, steps]
  );

  const availableTabs = useMemo(() => {
    const tabs = [];
    if (hasAnyNumericArray) tabs.push({ id: "array", label: "Array" });
    if (hasStack) tabs.push({ id: "stack", label: "Stack" });
    if (callTree.totalCalls >= 2 || forcedTab === "calltree") {
      tabs.push({ id: "calltree", label: "Call tree" });
    }
    if (detectedStructures.some((d) => d.kind === "linkedlist")) {
      tabs.push({ id: "linkedlist", label: "Linked list" });
    }
    if (detectedStructures.some((d) => d.kind === "bintree" || d.kind === "tree")) {
      tabs.push({ id: "tree", label: "Tree" });
    }
    if (detectedStructures.some((d) => d.kind === "graph")) {
      tabs.push({ id: "graph", label: "Graph" });
    }
    if (detectedStructures.some((d) => d.kind === "grid")) {
      tabs.push({ id: "grid", label: "Grid" });
    }
    if (tabs.length === 0) {
      tabs.push({ id: "array", label: "Array" }, { id: "stack", label: "Stack" });
    }
    return tabs;
  }, [hasAnyNumericArray, hasStack, callTree.totalCalls, forcedTab, detectedStructures]);

  const autoTab = useMemo(
    () => detectAutoTab(callTree, detectedStructures, hasAnyNumericArray),
    [callTree, detectedStructures, hasAnyNumericArray]
  );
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
      activeTab === "calltree"
        ? createRecursionTreeScene()
        : activeTab === "linkedlist"
        ? createLinkedListScene()
        : activeTab === "tree"
        ? createTreeScene()
        : activeTab === "graph"
        ? createGraphScene()
        : activeTab === "grid"
        ? createGridScene()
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
      pendingLineText,
      lineText: activeLineText,
      mergeRepeats,
      graphRoles: effectiveGraphRoles,
      showDependencies,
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
      pendingLineText,
      lineText: activeLineText,
      mergeRepeats,
      graphRoles: effectiveGraphRoles,
      showDependencies,
    });
  }, [
    steps,
    stepIndex,
    current,
    previous,
    stack,
    vars,
    selectedArrayName,
    activeLineText,
    pendingLineText,
    mergeRepeats,
    effectiveGraphRoles,
    showDependencies,
  ]);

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
              flexWrap: "wrap",
              padding: "2px",
              borderRadius: "var(--radius)",
              background: "var(--surface-0)",
              border: "1px solid var(--border)",
            }}
          >
            {availableTabs.map((tab) => {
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

          {activeTab === "calltree" && (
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

          {activeTab === "graph" && (
            <button
              type="button"
              onClick={() => setShowRolesPanel((v) => !v)}
              className="glass-control"
              style={{
                padding: "4px 10px",
                fontSize: "11px",
                background: showRolesPanel ? "var(--accent-soft)" : "var(--surface-2)",
                borderColor: showRolesPanel ? "var(--accent)" : "var(--border)",
                color: showRolesPanel ? "var(--accent-hover)" : "var(--text-secondary)",
              }}
            >
              Roles
            </button>
          )}

          {activeTab === "grid" && (
            <button
              type="button"
              onClick={() => setShowDependencies((v) => !v)}
              className="glass-control"
              style={{
                padding: "4px 10px",
                fontSize: "11px",
                background: showDependencies ? "var(--accent-soft)" : "var(--surface-2)",
                borderColor: showDependencies ? "var(--accent)" : "var(--border)",
                color: showDependencies ? "var(--accent-hover)" : "var(--text-secondary)",
              }}
            >
              {showDependencies ? "Show dependencies: On" : "Show dependencies: Off"}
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

      {/* Graph Roles Dropdown Panel */}
      {activeTab === "graph" && showRolesPanel && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
            gap: "var(--space-2)",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--surface-0)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            fontSize: "11px",
          }}
        >
          {[
            { key: "visited", label: "Visited" },
            { key: "frontier", label: "Frontier" },
            { key: "current", label: "Current" },
            { key: "extra", label: "Extra label" },
          ].map((role) => (
            <label key={role.key} style={{ display: "flex", flexDirection: "column", gap: "3px", color: "var(--text-muted)" }}>
              <span>{role.label}</span>
              <select
                value={effectiveGraphRoles[role.key] || ""}
                onChange={(e) => updateRoleOverride(role.key, e.target.value)}
                style={{
                  padding: "3px 6px",
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: "6px",
                  color: "var(--text)",
                  fontSize: "11px",
                  fontFamily: "var(--font-mono)",
                }}
              >
                <option value="">(none)</option>
                {guessedRoles.candidates.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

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
          {activeTab === "calltree" ? (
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
      {activeTab === "calltree" && (callTree.totalCalls > MAX_TREE_NODES || (callTree.totalCalls > 20 && !mergeRepeats)) && (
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
      {activeTab === "calltree" && callTree.totalCalls > 0 && (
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
