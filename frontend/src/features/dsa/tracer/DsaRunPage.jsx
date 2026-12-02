import React, { useState } from "react";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import { runTrace } from "./runTrace";

const DEFAULT_CODE = `def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

result = binary_search([1, 3, 5, 7, 9, 11], 7)
`;

export default function DsaRunPage() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [steps, setSteps] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleRun = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await runTrace(code);
      const errStep = result.find((s) => s.event === "error");
      if (errStep) {
        setError(errStep.msg || "Execution error");
      }
      setSteps(result);
    } catch (err) {
      setError(err?.message || "Could not run Python tracer in browser.");
      setSteps(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/dsa" backLabel="DSA Lab" title="Python Tracer" />

      <main
        className="page-enter"
        style={{
          maxWidth: "1000px",
          margin: "0 auto",
          padding: "var(--space-5)",
          width: "100%",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)" }}>
            <h1 style={{ fontSize: "18px", margin: 0 }}>Code</h1>
            <button
              type="button"
              onClick={handleRun}
              disabled={loading}
              className="glass-control glass-btn-primary"
              style={{
                padding: "8px 18px",
                fontSize: "14px",
                opacity: loading ? 0.65 : 1,
                cursor: loading ? "not-allowed" : "pointer",
              }}
            >
              {loading ? "Running..." : "Run"}
            </button>
          </div>

          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={14}
            spellCheck={false}
            aria-label="Python code input"
            style={{
              width: "100%",
              padding: "var(--space-3)",
              background: "var(--surface-0)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              color: "var(--text)",
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
              lineHeight: 1.5,
              resize: "vertical",
              outline: "none",
            }}
          />
        </GlassPanel>

        {error && (
          <GlassPanel
            style={{
              padding: "var(--space-4)",
              borderLeft: "3px solid var(--danger)",
              color: "#fca5a5",
              fontSize: "14px",
            }}
          >
            <strong>Something went wrong:</strong> {error}
          </GlassPanel>
        )}

        {steps && (
          <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ fontSize: "16px", margin: 0 }}>Trace Output</h2>
              <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                {steps.length} {steps.length === 1 ? "step" : "steps"}
              </span>
            </div>

            <pre
              style={{
                margin: 0,
                padding: "var(--space-3)",
                background: "var(--surface-0)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                color: "var(--text-secondary)",
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                lineHeight: 1.5,
                maxHeight: "420px",
                overflow: "auto",
              }}
            >
              {JSON.stringify(steps, null, 2)}
            </pre>
          </GlassPanel>
        )}
      </main>
    </div>
  );
}
