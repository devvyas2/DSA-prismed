import React, { useEffect } from "react";
import GlassPanel from "../../../shared/GlassPanel";
import { IconCheck, IconFlame, IconX, IconZap } from "../../../shared/Icons";

export default function PredictCard({
  predict,
  onAnswer,
  onSkip,
  onContinue,
  onTurnOff,
  onReplayMissed,
  onRunAgain,
  lastEarnedXp = 0,
}) {
  const activeQ = predict.pending || predict.revealedQuestion;
  const isRevealed = Boolean(predict.revealedQuestion && !predict.pending);
  const result = activeQ ? predict.results[activeQ.id] : null;

  // Keyboard shortcuts: 1-4 to pick option, Enter to Continue
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === "textarea" || tag === "input" || tag === "select") return;

      if (predict.pending && !isRevealed) {
        const num = Number(e.key);
        if (num >= 1 && num <= predict.pending.options.length) {
          e.preventDefault();
          onAnswer(num - 1);
        }
      } else if (isRevealed && e.key === "Enter") {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [predict.pending, isRevealed, onAnswer, onContinue]);

  if (!predict.enabled) return null;

  // End-of-run Summary Card
  if (predict.allDone) {
    const { total, score, accuracy, longestStreak, byType } = predict.summary;
    const missedCount = total - score;

    return (
      <GlassPanel
        className="predict-sheet-mobile"
        style={{
          padding: "var(--space-4)",
          borderLeft: "3px solid var(--accent)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-3)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ fontSize: "16px", margin: 0 }}>Prediction Summary</h3>
          <button
            type="button"
            onClick={onTurnOff}
            className="glass-control"
            style={{ padding: "4px 8px", fontSize: "11px", color: "var(--text-muted)" }}
          >
            Turn off
          </button>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
          <span>
            <strong style={{ color: "var(--text)" }}>{score}/{total}</strong>{" "}
            <span style={{ color: "var(--text-muted)" }}>score</span>
          </span>
          <span>
            <strong style={{ color: "var(--accent-hover)" }}>{accuracy}%</strong>{" "}
            <span style={{ color: "var(--text-muted)" }}>accuracy</span>
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <IconFlame size={13} style={{ color: "var(--accent)" }} />
            <strong style={{ color: "var(--text)" }}>{longestStreak}</strong>{" "}
            <span style={{ color: "var(--text-muted)" }}>best streak</span>
          </span>
        </div>

        <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
          Values {byType.value?.correct || 0}/{byType.value?.total || 0}, Which line runs next{" "}
          {byType.branch?.correct || 0}/{byType.branch?.total || 0}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
          {missedCount > 0 && (
            <button
              type="button"
              onClick={onReplayMissed}
              className="glass-control glass-btn-spark"
              style={{ padding: "7px 12px", fontSize: "12px" }}
            >
              Replay missed questions ({missedCount})
            </button>
          )}
          <button
            type="button"
            onClick={onRunAgain}
            className="glass-control glass-btn-primary"
            style={{ padding: "7px 14px", fontSize: "12px" }}
          >
            Run again
          </button>
        </div>
      </GlassPanel>
    );
  }

  if (!activeQ) return null;

  const qIndex = predict.questions.findIndex((q) => q.id === activeQ.id);

  return (
    <GlassPanel
      className="predict-sheet-mobile"
      style={{
        padding: "var(--space-4)",
        borderLeft: isRevealed
          ? result?.correct
            ? "3px solid var(--success)"
            : "3px solid var(--danger)"
          : "3px solid var(--accent-secondary)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-3)",
      }}
    >
      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--accent-secondary)" }}>
            Question {qIndex + 1} / {predict.questions.length}
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px", color: "var(--accent-hover)" }}>
            <IconFlame size={13} />
            <span>{predict.streak}</span>
          </span>
        </div>

        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          {!isRevealed && (
            <button
              type="button"
              onClick={onSkip}
              className="glass-control"
              style={{ padding: "3px 8px", fontSize: "11px", color: "var(--text-muted)" }}
            >
              Skip
            </button>
          )}
          <button
            type="button"
            onClick={onTurnOff}
            className="glass-control"
            style={{ padding: "3px 8px", fontSize: "11px", color: "var(--text-muted)" }}
          >
            Turn off
          </button>
        </div>
      </div>

      {/* Prompt */}
      <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--text)" }}>
        {activeQ.prompt}
      </div>

      {/* 4 Tappable Options */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "var(--space-2)" }}>
        {activeQ.options.map((opt, idx) => {
          const isCorrectOpt = idx === activeQ.answerIndex;
          const isChosenOpt = result?.chosen === idx;

          let bg = "var(--surface-0)";
          let border = "1px solid var(--border)";
          let textColor = "var(--text)";

          if (isRevealed) {
            if (isCorrectOpt) {
              bg = "var(--success-soft)";
              border = "1px solid var(--success)";
              textColor = "#6ee7b7";
            } else if (isChosenOpt && !isCorrectOpt) {
              bg = "var(--danger-soft)";
              border = "1px solid var(--danger)";
              textColor = "#fca5a5";
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={isRevealed}
              onClick={() => onAnswer(idx)}
              className="glass-control"
              style={{
                justifyContent: "space-between",
                padding: "9px 12px",
                background: bg,
                border,
                color: textColor,
                fontFamily: "var(--font-mono)",
                fontSize: "12px",
                textAlign: "left",
                cursor: isRevealed ? "default" : "pointer",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "11px" }}>{idx + 1}.</span>
                <span>{opt}</span>
              </span>
              {isRevealed && isCorrectOpt && <IconCheck size={14} />}
              {isRevealed && isChosenOpt && !isCorrectOpt && <IconX size={14} />}
            </button>
          );
        })}
      </div>

      {/* Explanation & Continue */}
      {isRevealed && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-2)",
            paddingTop: "var(--space-2)",
            borderTop: "1px solid var(--border)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "var(--space-2)" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: result?.correct ? "#34d399" : "#f87171",
              }}
            >
              {result?.correct ? "Correct!" : "Not quite."}
            </span>

            {result?.correct && lastEarnedXp > 0 && (
              <span className="badge-pill badge-spark" style={{ fontSize: "11px", padding: "2px 8px" }}>
                <IconZap size={11} />
                <span>+{lastEarnedXp} XP</span>
              </span>
            )}
          </div>

          <div style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.5 }}>
            {activeQ.explanation}
          </div>

          <button
            type="button"
            onClick={onContinue}
            className="glass-control glass-btn-primary"
            style={{ padding: "8px 14px", fontSize: "13px", alignSelf: "flex-end" }}
          >
            Continue (Enter)
          </button>
        </div>
      )}
    </GlassPanel>
  );
}
