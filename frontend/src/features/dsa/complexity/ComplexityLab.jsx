import React, { useMemo, useRef, useState } from "react";
import GlassPanel from "../../../shared/GlassPanel";
import { runCount } from "../tracer/runCount";
import { fitComplexity } from "./fitComplexity";

const SERIES_COLORS = {
  primary: "#f59e0b",
  compare: "#06b6d4",
};

function ComplexityChart({ primaryPoints, comparePoints, logScale, primaryName, compareName }) {
  const [hovered, setHovered] = useState(null);

  const W = 520;
  const H = 230;
  const PAD_L = 54;
  const PAD_R = 20;
  const PAD_T = 18;
  const PAD_B = 34;

  const allPts = [...primaryPoints, ...comparePoints].filter((p) => p.n > 0 && p.steps > 0);

  const { mapX, mapY, xTicks, yTicks } = useMemo(() => {
    if (allPts.length === 0) {
      return {
        mapX: () => PAD_L,
        mapY: () => H - PAD_B,
        xTicks: [],
        yTicks: [],
      };
    }

    const tx = (n) => (logScale ? Math.log10(Math.max(n, 1)) : n);
    const ty = (s) => (logScale ? Math.log10(Math.max(s, 1)) : s);

    const xs = allPts.map((p) => tx(p.n));
    const ys = allPts.map((p) => ty(p.steps));
    const minX = logScale ? Math.min(...xs) : 0;
    const maxX = Math.max(...xs, minX + 1);
    const minY = logScale ? Math.min(...ys) : 0;
    const maxY = Math.max(...ys, minY + 1);

    const mx = (n) => PAD_L + ((tx(n) - minX) / (maxX - minX)) * (W - PAD_L - PAD_R);
    const my = (s) => H - PAD_B - ((ty(s) - minY) / (maxY - minY)) * (H - PAD_T - PAD_B);

    const uniqueNs = Array.from(new Set(allPts.map((p) => p.n))).sort((a, b) => a - b);
    const xt = uniqueNs.length <= 6
      ? uniqueNs
      : [uniqueNs[0], uniqueNs[Math.floor(uniqueNs.length / 2)], uniqueNs[uniqueNs.length - 1]];

    const maxStep = Math.max(...allPts.map((p) => p.steps));
    const minStep = Math.min(...allPts.map((p) => p.steps));
    const yt = logScale ? [minStep, Math.round(Math.sqrt(minStep * maxStep)), maxStep] : [0, Math.round(maxStep / 2), maxStep];

    return { mapX: mx, mapY: my, xTicks: xt, yTicks: yt };
  }, [allPts, logScale]);

  const toPath = (pts) => {
    if (pts.length === 0) return "";
    return pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${mapX(p.n).toFixed(1)} ${mapY(p.steps).toFixed(1)}`)
      .join(" ");
  };

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          background: "var(--surface-0)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
        }}
      >
        {/* Axes */}
        <line x1={PAD_L} y1={H - PAD_B} x2={W - PAD_R} y2={H - PAD_B} stroke="#334155" strokeWidth="1" />
        <line x1={PAD_L} y1={PAD_T} x2={PAD_L} y2={H - PAD_B} stroke="#334155" strokeWidth="1" />

        {/* Y gridlines & labels */}
        {yTicks.map((val, idx) => {
          const y = mapY(val);
          return (
            <g key={`y-${idx}`}>
              <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="#1e293b" strokeDasharray="3 3" />
              <text x={PAD_L - 6} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
              </text>
            </g>
          );
        })}

        {/* X labels */}
        {xTicks.map((val) => (
          <text
            key={`x-${val}`}
            x={mapX(val)}
            y={H - 12}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="10"
            fontFamily="monospace"
          >
            {val}
          </text>
        ))}

        {/* Compare line */}
        {comparePoints.length > 0 && (
          <path d={toPath(comparePoints)} fill="none" stroke={SERIES_COLORS.compare} strokeWidth="2" />
        )}

        {/* Primary line */}
        {primaryPoints.length > 0 && (
          <path d={toPath(primaryPoints)} fill="none" stroke={SERIES_COLORS.primary} strokeWidth="2.5" />
        )}

        {/* Compare points */}
        {comparePoints.map((p) => (
          <circle
            key={`cmp-${p.n}`}
            cx={mapX(p.n)}
            cy={mapY(p.steps)}
            r={4}
            fill={p.truncated ? "#ef4444" : SERIES_COLORS.compare}
            stroke="#090d14"
            strokeWidth="1.5"
            style={{ cursor: "pointer" }}
            onMouseEnter={() => setHovered({ ...p, series: compareName, color: SERIES_COLORS.compare })}
            onMouseLeave={() => setHovered(null)}
          />
        ))}

        {/* Primary points */}
        {primaryPoints.map((p) => (
          <circle
            key={`pri-${p.n}`}
            cx={mapX(p.n)}
            cy={mapY(p.steps)}
            r={4.5}
            fill={p.truncated ? "#ef4444" : SERIES_COLORS.primary}
            stroke="#090d14"
            strokeWidth="1.5"
            style={{ cursor: "pointer" }}
            onMouseEnter={() => setHovered({ ...p, series: primaryName, color: SERIES_COLORS.primary })}
            onMouseLeave={() => setHovered(null)}
          />
        ))}
      </svg>

      {hovered && (
        <div
          style={{
            position: "absolute",
            top: "8px",
            right: "10px",
            padding: "5px 10px",
            background: "var(--surface-1)",
            border: `1px solid ${hovered.color}`,
            borderRadius: "8px",
            fontFamily: "var(--font-mono)",
            fontSize: "11px",
            color: "var(--text)",
            pointerEvents: "none",
          }}
        >
          {hovered.series}: n={hovered.n}, steps={hovered.steps}
          {hovered.truncated ? " (truncated)" : ""}
        </div>
      )}
    </div>
  );
}

export default function ComplexityLab({
  code,
  bench,
  label = "Current code",
  compareOptions = [],
}) {
  const [points, setPoints] = useState([]);
  const [comparePoints, setComparePoints] = useState([]);
  const [compareId, setCompareId] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [logScale, setLogScale] = useState(false);
  const [benchError, setBenchError] = useState(null);
  const cancelRef = useRef(false);

  const fit = useMemo(() => fitComplexity(points), [points]);
  const compareOption = useMemo(
    () => compareOptions.find((o) => o.id === compareId) || null,
    [compareOptions, compareId]
  );
  const compareFit = useMemo(
    () => (comparePoints.length >= 3 ? fitComplexity(comparePoints) : null),
    [comparePoints]
  );

  const runSeries = async (targetCode, targetBench, onPoint) => {
    const sizes = targetBench?.sizes || [];
    for (let i = 0; i < sizes.length; i += 1) {
      if (cancelRef.current) break;
      const n = sizes[i];
      const res = await runCount(targetCode, targetBench, n);
      if (res.error) {
        setBenchError(res.error);
        break;
      }
      onPoint({ n, steps: res.lines, calls: res.calls, truncated: res.truncated });
      setProgress((prev) => ({ ...prev, done: prev.done + 1 }));
      await new Promise((r) => setTimeout(r, 0));
    }
  };

  const handleMeasure = async (overrideCompareId = compareId) => {
    if (!bench || running) return;
    cancelRef.current = false;
    setRunning(true);
    setBenchError(null);
    setPoints([]);
    setComparePoints([]);

    const cmp = compareOptions.find((o) => o.id === overrideCompareId) || null;
    const total = (bench.sizes?.length || 0) + (cmp ? cmp.bench?.sizes?.length || 0 : 0);
    setProgress({ done: 0, total });

    try {
      await runSeries(code, bench, (pt) => {
        setPoints((prev) => [...prev, pt]);
      });

      if (cmp && !cancelRef.current) {
        await runSeries(cmp.code, cmp.bench, (pt) => {
          setComparePoints((prev) => [...prev, pt]);
        });
      }
    } finally {
      setRunning(false);
    }
  };

  const handleCancel = () => {
    cancelRef.current = true;
  };

  const handleCompareChange = (nextId) => {
    setCompareId(nextId);
    if (points.length > 0 && !running) {
      handleMeasure(nextId);
    }
  };

  if (!bench) {
    return (
      <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
        No benchmark configuration for this sample.
      </p>
    );
  }

  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <GlassPanel
      style={{
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      {/* Controls Row */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => handleMeasure()}
            disabled={running}
            className="glass-control glass-btn-primary"
            style={{ padding: "6px 14px", fontSize: "12px", opacity: running ? 0.65 : 1 }}
          >
            {running ? "Measuring..." : points.length > 0 ? "Re-run" : "Run benchmark"}
          </button>

          {running && (
            <button
              type="button"
              onClick={handleCancel}
              className="glass-control"
              style={{ padding: "6px 10px", fontSize: "12px", color: "#fca5a5" }}
            >
              Cancel
            </button>
          )}

          {compareOptions.length > 0 && (
            <select
              value={compareId}
              onChange={(e) => handleCompareChange(e.target.value)}
              disabled={running}
              aria-label="Compare complexity with"
              style={{
                padding: "5px 10px",
                background: "var(--surface-0)",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                color: "var(--text)",
                fontSize: "12px",
              }}
            >
              <option value="">Compare with...</option>
              {compareOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Linear / Log-log Toggle */}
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
            { id: false, label: "Linear" },
            { id: true, label: "Log-log" },
          ].map((opt) => (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => setLogScale(opt.id)}
              className="glass-control"
              style={{
                padding: "4px 10px",
                fontSize: "11px",
                background: logScale === opt.id ? "var(--accent-soft)" : "transparent",
                color: logScale === opt.id ? "var(--accent-hover)" : "var(--text-muted)",
                border: "none",
                borderRadius: "8px",
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Progress Bar */}
      {running && (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <div style={{ height: "6px", background: "var(--surface-0)", borderRadius: "4px", overflow: "hidden" }}>
            <div style={{ width: `${pct}%`, height: "100%", background: "var(--accent)" }} />
          </div>
          <span style={{ fontSize: "11px", fontFamily: "var(--font-mono)", color: "var(--text-muted)" }}>
            Running size {progress.done} / {progress.total}
          </span>
        </div>
      )}

      {benchError && (
        <div style={{ padding: "var(--space-2) var(--space-3)", background: "var(--danger-soft)", borderRadius: "var(--radius)", color: "#fca5a5", fontSize: "12px" }}>
          {benchError}
        </div>
      )}

      {/* Headline Fit */}
      {points.length >= 3 && (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "var(--space-2)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>
              Behaves like <span style={{ color: "var(--accent-hover)", fontFamily: "var(--font-mono)" }}>{fit.label}</span>
            </span>
            <span className="badge-pill badge-spark" style={{ fontSize: "10px", padding: "2px 7px" }}>
              {fit.confidence}
            </span>
          </div>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
            {fit.formulaText}
          </span>
        </div>
      )}

      {/* SVG Chart (stacks cleanly above legend on all widths) */}
      {(points.length > 0 || comparePoints.length > 0) && (
        <ComplexityChart
          primaryPoints={points}
          comparePoints={comparePoints}
          logScale={logScale}
          primaryName={label}
          compareName={compareOption?.name || "Compare"}
        />
      )}

      {/* Legend */}
      {(points.length > 0 || comparePoints.length > 0) && (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: SERIES_COLORS.primary }} />
            <span style={{ color: "var(--text)" }}>{label}</span>
            {points.length >= 3 && (
              <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-hover)" }}>
                ({fit.label})
              </span>
            )}
            {points.some((p) => p.truncated) && (
              <span style={{ fontSize: "11px", color: "#fca5a5" }}>• some sizes truncated</span>
            )}
          </div>

          {compareOption && comparePoints.length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: SERIES_COLORS.compare }} />
              <span style={{ color: "var(--text)" }}>{compareOption.name}</span>
              {compareFit && (
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--accent-secondary)" }}>
                  ({compareFit.label})
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>
        We count executed lines as a stand-in for work. {bench.worstCaseNote || ""}
      </div>
    </GlassPanel>
  );
}
