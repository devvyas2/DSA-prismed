import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import GlassPanel from "../../../shared/GlassPanel";
import { IconHelp, IconRotate } from "../../../shared/Icons";
import { createArrayScene, getNumericArrays } from "../scenes/arrayScene";
import { createStackScene } from "../scenes/stackScene";
import { disposeObject3D } from "../scenes/sceneUtils";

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

const DEFAULT_CAM_POS = new THREE.Vector3(0, 0.24, 0.62);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 0.08, 0);

export default function TraceViewport({ trace, activeLineText = "" }) {
  const containerRef = useRef(null);
  const threeRef = useRef(null);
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

  // Initialize Three.js WebGLRenderer + CSS2DRenderer + OrbitControls once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 280;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.04, 10);
    camera.position.copy(DEFAULT_CAM_POS);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(width, height);
    labelRenderer.domElement.style.position = "absolute";
    labelRenderer.domElement.style.top = "0";
    labelRenderer.domElement.style.left = "0";
    labelRenderer.domElement.style.pointerEvents = "none";
    container.appendChild(labelRenderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.25;
    controls.maxDistance = 1.8;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // Soft lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(0.6, 1.2, 0.8);
    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.45);
    fillLight.position.set(-0.6, 0.5, -0.4);
    scene.add(ambient, keyLight, fillLight);

    // Soft ground grid sitting on y = 0
    const grid = new THREE.GridHelper(0.9, 12, 0x334155, 0x1e293b);
    grid.position.y = 0;
    scene.add(grid);

    threeRef.current = { scene, camera, renderer, labelRenderer, controls };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      labelRenderer.setSize(w, h);
    };

    const observer = new ResizeObserver(handleResize);
    observer.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      if (sceneCtrlRef.current?.tick) {
        sceneCtrlRef.current.tick(dt);
      }
      controls.update();
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      controls.dispose();

      if (sceneCtrlRef.current) {
        scene.remove(sceneCtrlRef.current.group);
        sceneCtrlRef.current.dispose();
        sceneCtrlRef.current = null;
      }

      disposeObject3D(scene);
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      if (labelRenderer.domElement.parentNode === container) {
        container.removeChild(labelRenderer.domElement);
      }
      threeRef.current = null;
    };
  }, []);

  // Swap active scene factory when activeTab changes
  useEffect(() => {
    const ctx = threeRef.current;
    if (!ctx) return;

    if (sceneCtrlRef.current) {
      ctx.scene.remove(sceneCtrlRef.current.group);
      sceneCtrlRef.current.dispose();
      sceneCtrlRef.current = null;
    }

    const ctrl = activeTab === "stack" ? createStackScene() : createArrayScene();
    ctx.scene.add(ctrl.group);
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
    const ctx = threeRef.current;
    if (!ctx) return;
    ctx.camera.position.copy(DEFAULT_CAM_POS);
    ctx.controls.target.copy(DEFAULT_CAM_TARGET);
    ctx.controls.update();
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
