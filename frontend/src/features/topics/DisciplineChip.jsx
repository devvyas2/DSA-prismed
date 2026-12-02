import React from "react";
import { getDisciplineColor } from "../../shared/helpers";
import { playClickSound } from "../../shared/audio";

export default function DisciplineChip({ label, isSelected, onClick, count = null }) {
  const color = label === "All" ? "#38BDF8" : getDisciplineColor(label);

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
        gap: "8px",
        padding: "6px 14px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: isSelected ? 700 : 500,
        color: isSelected ? "#F8FAFC" : "var(--paper-400)",
        backgroundColor: isSelected ? "rgba(56, 189, 248, 0.16)" : "rgba(255, 255, 255, 0.04)",
        borderColor: isSelected ? color : "rgba(255, 255, 255, 0.08)",
        boxShadow: isSelected ? `0 0 12px ${color}35` : "none",
        cursor: "pointer",
        transition: "all 140ms ease",
      }}
    >
      <span
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          backgroundColor: color,
          boxShadow: isSelected ? `0 0 8px ${color}` : "none",
        }}
      />
      <span>{label}</span>
      {count !== null && (
        <span
          style={{
            fontSize: "10px",
            fontFamily: "var(--font-mono)",
            background: "rgba(255, 255, 255, 0.1)",
            padding: "1px 5px",
            borderRadius: "999px",
            opacity: 0.8,
          }}
        >
          {count}
        </span>
      )}
    </button>
  );
}
