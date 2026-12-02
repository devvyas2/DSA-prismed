import React from "react";
import GlassPanel from "../../../shared/GlassPanel";
import { IconCube } from "../../../shared/Icons";

export default function TraceViewport({ trace }) {
  const stepCount = trace?.steps?.length || 0;

  return (
    <GlassPanel
      style={{
        padding: "var(--space-5)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        gap: "var(--space-2)",
        minHeight: "150px",
        background: "var(--surface-1)",
        border: "1px dashed var(--border)",
      }}
    >
      <span style={{ color: "var(--accent)", display: "flex" }}>
        <IconCube size={22} />
      </span>
      <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--text)" }}>
        3D view coming next
      </div>
      <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
        {stepCount > 0
          ? `Connected to trace (${stepCount} steps, at step ${trace.index + 1})`
          : "Run a sample to inspect execution steps"}
      </div>
    </GlassPanel>
  );
}
