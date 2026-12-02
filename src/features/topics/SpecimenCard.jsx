import React from "react";
import { Link } from "react-router-dom";
import { getDisciplineColor, getCatalogNumber } from "../../shared/helpers";
import { playClickSound } from "../../shared/audio";

export default function SpecimenCard({ topic, index = 0, mastery = null }) {
  const disciplineColor = getDisciplineColor(topic.discipline);
  const catalogNum = getCatalogNumber(topic.id, index);
  const isScannerMarker = ["circuit-board", "differential-gearbox", "four-stroke-engine"].includes(topic.id);
  const isSolved = mastery && mastery.bestPercentage >= 80;

  return (
    <Link
      to={`/topics/${topic.id}`}
      onClick={playClickSound}
      style={{
        display: "block",
        textDecoration: "none",
        color: "inherit",
        outline: "none",
        height: "100%",
      }}
    >
      <div
        className="glass-card"
        style={{
          position: "relative",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "22px",
          background: "rgba(15, 23, 42, 0.75)",
          border: isSolved ? "1px solid rgba(16, 185, 129, 0.35)" : "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: "16px",
        }}
      >
        {/* Top discipline-coloured accent line */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: isSolved
              ? "linear-gradient(90deg, #10B981, #059669)"
              : `linear-gradient(90deg, ${disciplineColor}, rgba(56, 189, 248, 0.4))`,
          }}
        />

        <div>
          {/* Header row: catalog number, mastery & tools */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--paper-400)",
                  background: "rgba(255, 255, 255, 0.06)",
                  padding: "2px 7px",
                  borderRadius: "4px",
                }}
              >
                {catalogNum}
              </span>

              {isSolved && (
                <span
                  className="badge-pill badge-success"
                  style={{ fontSize: "11px", padding: "2px 8px" }}
                >
                  ✓ {mastery.bestPercentage}%
                </span>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {isScannerMarker && (
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "11px",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    backgroundColor: "rgba(16, 185, 129, 0.12)",
                    color: "#34D399",
                    border: "1px solid rgba(16, 185, 129, 0.25)",
                  }}
                  title="Supported by Diagram Scanner"
                >
                  📷 CV
                </span>
              )}
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: "12px",
                  color: "var(--paper-400)",
                }}
              >
                📍 {topic.partsCount || topic.parts?.length || 5} pins
              </span>
            </div>
          </div>

          {/* Title */}
          <h3
            style={{
              fontSize: "19px",
              fontWeight: 700,
              lineHeight: 1.3,
              marginBottom: "8px",
              color: "#F8FAFC",
            }}
          >
            {topic.name}
          </h3>

          {/* Description */}
          <p
            style={{
              fontSize: "14px",
              color: "var(--paper-300)",
              lineHeight: 1.5,
              marginBottom: "16px",
            }}
          >
            {topic.description}
          </p>
        </div>

        {/* Footer row: Discipline & Action button */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            paddingTop: "12px",
            borderTop: "1px solid rgba(255, 255, 255, 0.06)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: disciplineColor,
                boxShadow: `0 0 8px ${disciplineColor}`,
              }}
            />
            <span
              style={{
                fontSize: "12px",
                fontWeight: 600,
                color: "var(--paper-300)",
              }}
            >
              {topic.discipline}
            </span>
          </div>

          <span
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: "#38BDF8",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            Launch Bench →
          </span>
        </div>
      </div>
    </Link>
  );
}
