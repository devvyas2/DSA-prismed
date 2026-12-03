import React, { useEffect, useId, useRef, useState } from "react";

export default function MermaidDiagram({ chart }) {
  const containerRef = useRef(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    async function renderChart() {
      if (!chart || !containerRef.current) return;
      try {
        const mod = await import("mermaid");
        const mermaid = mod.default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "strict",
        });
        const { svg } = await mermaid.render(`dsa-flow-${uid}`, chart);
        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg;
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    renderChart();
    return () => {
      cancelled = true;
    };
  }, [chart, uid]);

  if (failed) {
    return (
      <pre
        style={{
          margin: 0,
          padding: "var(--space-3)",
          background: "var(--surface-0)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          fontFamily: "var(--font-mono)",
          fontSize: "12px",
          color: "var(--text-secondary)",
          overflowX: "auto",
        }}
      >
        {chart}
      </pre>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        overflowX: "auto",
        padding: "var(--space-3)",
        background: "var(--surface-0)",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius)",
        textAlign: "center",
      }}
    />
  );
}
