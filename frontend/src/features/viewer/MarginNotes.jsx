import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import GlassPanel from "../../shared/GlassPanel";
import TutorBox from "../tutor/TutorBox";
import { IconTarget } from "../../shared/Icons";

export default function MarginNotes({
  topicId,
  topicName = null,
  selectedPart = null,
  partNumber = null,
  totalParts = 5,
}) {
  const [searchParams] = useSearchParams();
  const isDebug = searchParams.get("debug") === "1";

  return (
    <GlassPanel
      strong
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-4)",
        padding: "var(--space-5)",
      }}
    >
      <div>
        {!selectedPart ? (
          <div>
            <div
              style={{
                padding: "var(--space-5) var(--space-4)",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "var(--space-2)",
                backgroundColor: "var(--surface-2)",
                borderRadius: "var(--radius)",
                border: "1px dashed var(--border)",
                marginBottom: "var(--space-4)",
              }}
            >
              <span style={{ color: "var(--accent)", display: "flex" }}>
                <IconTarget size={22} />
              </span>
              <h4 style={{ fontSize: "16px", color: "var(--text)", margin: 0 }}>
                {topicName || "Specimen Bench"}
              </h4>
              <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0, maxWidth: "280px" }}>
                Select a numbered pin on the 3D model to inspect a part, or ask a question below.
              </p>
            </div>

            <TutorBox topicId={topicId} partId={null} partName={null} topicName={topicName} />
          </div>
        ) : (
          <div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "var(--space-2)",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--accent)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                }}
              >
                Part {partNumber || 1} of {totalParts}
              </span>
              {isDebug && selectedPart.hotspotPosition && (
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: "11px",
                    color: "var(--text-muted)",
                  }}
                >
                  {selectedPart.hotspotPosition}
                </span>
              )}
            </div>

            <h3
              style={{
                fontSize: "20px",
                color: "var(--text)",
                marginBottom: "var(--space-2)",
                lineHeight: 1.3,
              }}
            >
              {selectedPart.name}
            </h3>

            <p
              style={{
                fontSize: "14px",
                lineHeight: 1.6,
                color: "var(--text-secondary)",
                marginBottom: "var(--space-4)",
              }}
            >
              {selectedPart.explanation}
            </p>

            {/* Formula block only when the part has a formula */}
            {selectedPart.formulaOrLaw && selectedPart.formulaOrLaw.trim() && (
              <div
                style={{
                  padding: "var(--space-3) var(--space-4)",
                  backgroundColor: "var(--surface-0)",
                  borderLeft: "3px solid var(--accent-secondary)",
                  borderRadius: "0 var(--radius) var(--radius) 0",
                  fontFamily: "var(--font-mono)",
                  fontSize: "13px",
                  color: "var(--accent-secondary)",
                  marginBottom: "var(--space-4)",
                  overflowX: "auto",
                }}
              >
                <div
                  style={{
                    fontFamily: "var(--font-ui)",
                    fontSize: "11px",
                    color: "var(--text-muted)",
                    marginBottom: "4px",
                  }}
                >
                  Governing Formula
                </div>
                {selectedPart.formulaOrLaw}
              </div>
            )}

            <TutorBox
              topicId={topicId}
              partId={selectedPart.id}
              partName={selectedPart.name}
              topicName={topicName}
            />
          </div>
        )}
      </div>

      {/* Single Primary Quiz Action */}
      <div
        style={{
          paddingTop: "var(--space-4)",
          borderTop: "1px solid var(--border)",
        }}
      >
        <Link
          to={`/topics/${topicId}/quiz`}
          className="glass-control glass-btn-primary"
          style={{
            display: "flex",
            width: "100%",
            padding: "11px 16px",
            fontSize: "14px",
            textDecoration: "none",
          }}
        >
          Take Quiz
        </Link>
      </div>
    </GlassPanel>
  );
}
