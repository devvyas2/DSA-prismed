import React from "react";
import { getDisciplineColor } from "../../shared/helpers";
import { playClickSound } from "../../shared/audio";

export default function DisciplineChip({ label, isSelected, onClick, count = null }) {
  const color = label === "All" ? "var(--accent)" : getDisciplineColor(label);

  const handleClick = () => {
    playClickSound();
    onClick();
  };

  return (
    <button
      onClick={handleClick}
      className="glass-control"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "var(--space-2)",
        padding: "6px 12px",
        borderRadius: "var(--radius-pill)",
        fontSize: "12px",
        fontWeight: isSelected ? 600 : 500,
        color: isSelected ? "var(--text)" : "var(--text-muted)",
        backgroundColor: isSelected ? "var(--accent-soft)" : "var(--surface-1)",
        borderColor: isSelected ? "var(--accent)" : "var(--border)",
        cursor: "pointer",
        transition: "all var(--transition-fast)",
      }}
    >
      <span
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          backgroundColor: color,
          flexShrink: 0,
        }}
      />
      <span>{label}</span>
      {count !== null && (
        <span
          style={{
            fontSize: "11px",
            color: isSelected ? "var(--accent-hover)" : "var(--text-muted)",
            opacity: 0.85,
          }}
        >
          {count}
        </span>
      )}
    </button>
  );
}
