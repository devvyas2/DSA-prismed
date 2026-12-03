import React, { useMemo, useState } from "react";
import apiClient from "../../../api/client";
import GlassPanel from "../../../shared/GlassPanel";
import { IconSparkles } from "../../../shared/Icons";
import { buildEvidence, getTemplateHint } from "./buildEvidence";

export default function HintLadder({
  steps = [],
  sourceCode = "",
  problemTitle = null,
  statement = null,
  testResult = null,
  divergence = null,
  onHintRevealed = null,
}) {
  const [hints, setHints] = useState([]); // [{ level, hint, source }]
  const [loading, setLoading] = useState(false);
  const [rateLimited, setRateLimited] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const evidence = useMemo(
    () => buildEvidence({ steps, sourceCode, testResult, divergence }),
    [steps, sourceCode, testResult, divergence]
  );

  const nextLevel = hints.length + 1;
  const canAsk = nextLevel <= 3 && !loading;

  const requestHint = async (targetLevel) => {
    setLoading(true);
    setRateLimited(false);
    setErrorMsg(null);

    const templateHint = getTemplateHint(evidence, targetLevel);
    // Keep evidence payload under 3000 chars (exclude templates dict)
    const { templates: _omit, ...evPayload } = evidence;

    try {
      const res = await apiClient.post("/api/v1/dsa/hint", {
        level: targetLevel,
        problemTitle,
        statement,
        code: String(sourceCode || "").slice(0, 6000),
        evidence: evPayload,
        previousHints: hints.map((h) => h.hint).slice(-3),
        templateHint,
      });

      const data = res.data;
      setHints((prev) => {
        const next = [...prev, { level: data.level, hint: data.hint, source: data.source }];
        onHintRevealed?.(next.length);
        return next;
      });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) {
        setRateLimited(true);
        setErrorMsg("Take a breath, try again in a minute.");
      } else {
        // Offline / backend down fallback to deterministic template
        setHints((prev) => {
          const next = [...prev, { level: targetLevel, hint: templateHint, source: "template" }];
          onHintRevealed?.(next.length);
          return next;
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassPanel
      style={{
        padding: "var(--space-4)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span style={{ color: "var(--accent)", display: "flex" }}>
            <IconSparkles size={15} />
          </span>
          <span style={{ fontSize: "13px", fontWeight: 700, color: "var(--text)" }}>
            Hint Ladder ({hints.length}/3)
          </span>
        </div>

        {nextLevel <= 3 && (
          <button
            type="button"
            onClick={() => requestHint(nextLevel)}
            disabled={!canAsk}
            className="glass-control glass-btn-spark"
            style={{
              padding: "6px 12px",
              fontSize: "12px",
              opacity: canAsk ? 1 : 0.6,
            }}
          >
            {loading
              ? "Thinking..."
              : hints.length === 0
              ? "Need a hint?"
              : `Next hint (Level ${nextLevel})`}
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          style={{
            padding: "var(--space-2) var(--space-3)",
            borderRadius: "var(--radius)",
            background: rateLimited ? "var(--accent-soft)" : "var(--danger-soft)",
            color: rateLimited ? "var(--accent-hover)" : "#fca5a5",
            fontSize: "12px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "var(--space-2)",
          }}
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => requestHint(nextLevel)}
            className="glass-control"
            style={{ padding: "3px 8px", fontSize: "11px" }}
          >
            Retry
          </button>
        </div>
      )}

      {hints.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          {hints.map((h) => {
            const isBigger = h.level > 1;
            const isOffline = h.source === "template";
            return (
              <div
                key={h.level}
                style={{
                  padding: "var(--space-3)",
                  borderRadius: "var(--radius)",
                  background: "var(--surface-0)",
                  border: "1px solid var(--border)",
                  borderLeft: isBigger ? "3px solid var(--accent)" : "3px solid var(--accent-secondary)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-secondary)" }}>
                      Hint {h.level}
                    </span>
                    {isBigger && (
                      <span
                        style={{
                          fontSize: "10px",
                          padding: "1px 6px",
                          borderRadius: "var(--radius-pill)",
                          background: "var(--accent-soft)",
                          color: "var(--accent-hover)",
                        }}
                      >
                        bigger hint
                      </span>
                    )}
                  </div>

                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "10px",
                      padding: "1px 6px",
                      borderRadius: "var(--radius-pill)",
                      background: isOffline ? "var(--surface-2)" : "var(--accent-secondary-soft)",
                      color: isOffline ? "var(--text-muted)" : "var(--accent-secondary)",
                    }}
                  >
                    {isOffline ? "offline" : "AI"}
                  </span>
                </div>

                <div style={{ fontSize: "13px", color: "var(--text)", lineHeight: 1.5 }}>
                  {h.hint}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </GlassPanel>
  );
}
