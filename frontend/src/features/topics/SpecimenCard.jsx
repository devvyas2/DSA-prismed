import React from "react";
import { Link } from "react-router-dom";
import { getDisciplineColor } from "../../shared/helpers";
import { playClickSound } from "../../shared/audio";
import { IconCheck } from "../../shared/Icons";

export default function SpecimenCard({ topic, mastery = null }) {
  const disciplineColor = getDisciplineColor(topic.discipline);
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
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "var(--space-5)",
          background: "var(--surface-1)",
          border: isSolved ? "1px solid rgba(16, 185, 129, 0.35)" : "1px solid var(--border)",
          borderRadius: "var(--radius)",
          gap: "var(--space-4)",
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: "var(--space-2)",
              marginBottom: "var(--space-2)",
            }}
          >
            <h3
              style={{
                fontSize: "18px",
                fontWeight: 700,
                lineHeight: 1.3,
                color: "var(--text)",
              }}
            >
              {topic.name}
            </h3>

            {isSolved && (
              <span
                className="badge-pill badge-success"
                style={{ fontSize: "11px", padding: "2px 8px", flexShrink: 0 }}
                title={`Best score: ${mastery.bestPercentage}%`}
              >
                <IconCheck size={12} />
                <span>{mastery.bestPercentage}%</span>
              </span>
            )}
          </div>

          <p
            style={{
              fontSize: "14px",
              color: "var(--text-muted)",
              lineHeight: 1.5,
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {topic.description}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            paddingTop: "var(--space-3)",
            borderTop: "1px solid var(--border)",
          }}
        >
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              backgroundColor: disciplineColor,
              flexShrink: 0,
            }}
          />
          <span
            style={{
              fontSize: "12px",
              fontWeight: 500,
              color: "var(--text-secondary)",
            }}
          >
            {topic.discipline}
          </span>
        </div>
      </div>
    </Link>
  );
}
