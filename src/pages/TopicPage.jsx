import React, { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import ModelViewer from "../features/viewer/ModelViewer";
import MarginNotes from "../features/viewer/MarginNotes";
import GlassPanel from "../shared/GlassPanel";
import StateView from "../shared/StateView";
import { fetchTopicById } from "../api/topics";
import { getCatalogNumber } from "../shared/helpers";
import { useLoyalty } from "../shared/LoyaltyContext";
import { playClickSound } from "../shared/audio";

export default function TopicPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromScanner = searchParams.get("from") === "scanner";
  const initialHighlightPart = searchParams.get("highlight");

  const [topic, setTopic] = useState(null);
  const [selectedPartId, setSelectedPartId] = useState(null);
  const [hiddenPartIds, setHiddenPartIds] = useState([]);
  const [inspectedPartIds, setInspectedPartIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { triggerReward } = useLoyalty();

  const loadTopic = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTopicById(id);
      setTopic(data);
      if (data.parts && data.parts.length > 0) {
        const firstId = (initialHighlightPart && data.parts.some((p) => p.id === initialHighlightPart))
          ? initialHighlightPart
          : data.parts[0].id;
        setSelectedPartId(firstId);
        setInspectedPartIds(new Set([firstId]));
      }
      setHiddenPartIds([]);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id, initialHighlightPart]);

  useEffect(() => {
    loadTopic();
  }, [loadTopic]);

  const handleSelectPart = useCallback((partId) => {
    if (!partId) {
      setSelectedPartId(null);
      return;
    }
    setSelectedPartId(partId);
    playClickSound();

    setInspectedPartIds((prev) => {
      if (!prev.has(partId)) {
        const next = new Set(prev);
        next.add(partId);
        triggerReward("inspect_hotspot", `Inspected component: ${partId}`);
        return next;
      }
      return prev;
    });
  }, [triggerReward]);

  const handleToggleVisibility = useCallback((partId) => {
    playClickSound();
    setHiddenPartIds((prev) =>
      prev.includes(partId) ? prev.filter((i) => i !== partId) : [...prev, partId]
    );
  }, []);

  const handleIsolatePart = useCallback((partId) => {
    if (!topic || !topic.parts) return;
    playClickSound();
    const others = topic.parts.filter((p) => p.id !== partId).map((p) => p.id);
    setHiddenPartIds(others);
    setSelectedPartId(partId);
  }, [topic]);

  const handleShowAllParts = useCallback(() => {
    playClickSound();
    setHiddenPartIds([]);
  }, []);

  const selectedPart = topic?.parts?.find((p) => p.id === selectedPartId) || null;
  const selectedPartIndex = topic?.parts?.findIndex((p) => p.id === selectedPartId);
  const catalogNum = topic ? getCatalogNumber(topic.id, 0) : "";
  const totalParts = topic?.parts?.length || 0;
  const inspectedCount = inspectedPartIds.size;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar
        backTo="/"
        backLabel="Specimens"
        title={topic?.name}
        catalogNumber={catalogNum}
      />

      <main style={{ maxWidth: "1400px", margin: "0 auto", padding: "24px", width: "100%", flex: 1 }}>
        <StateView
          loading={loading}
          error={error}
          onRetry={loadTopic}
          emptyMessage="This topic is not on the bench."
          emptyAction={<Link to="/" style={{ color: "#38BDF8" }}>Return to Bench</Link>}
        >
          {topic && (
            <>
              {/* Telemetry & Hotspot Bounty Bar */}
              <div
                className="glass-card"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "14px",
                  padding: "12px 20px",
                  marginBottom: "20px",
                  background: "rgba(15, 23, 42, 0.8)",
                  borderRadius: "14px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontSize: "14px", fontWeight: 700, color: "#F8FAFC" }}>
                      📍 Inspection: {inspectedCount} / {totalParts} Hotspots
                    </span>
                    <span
                      className="badge-pill badge-spark"
                      style={{ fontSize: "11px", padding: "2px 8px" }}
                    >
                      +{inspectedCount * 10} ⚡ Earned
                    </span>
                  </div>

                  {fromScanner && (
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#34D399",
                        background: "rgba(16, 185, 129, 0.12)",
                        padding: "3px 8px",
                        borderRadius: "6px",
                      }}
                    >
                      📷 Matched from diagram scan
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <Link
                    to={`/topics/${topic.id}/quiz`}
                    onClick={playClickSound}
                    className="glass-control glass-btn-primary"
                    style={{ padding: "8px 16px", fontSize: "13px", borderRadius: "8px" }}
                  >
                    🎯 Take Knowledge Quiz (+50 ⚡)
                  </Link>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.25fr 0.75fr",
                  gap: "24px",
                  alignItems: "start",
                }}
              >
                {/* Left Column: 3D Viewer & Part Hierarchy List */}
                <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                  {topic.status === "not_in_demo" ? (
                    <GlassPanel
                      style={{
                        padding: "32px",
                        minHeight: "440px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center",
                        gap: "16px",
                        border: "1px dashed rgba(244, 63, 94, 0.35)",
                      }}
                    >
                      <div style={{ fontSize: "36px", color: "var(--coral)" }}>⊗</div>
                      <h3 style={{ fontSize: "20px", color: "var(--paper-100)", margin: 0 }}>
                        Specimen Excluded From Demo
                      </h3>
                      <p style={{ color: "var(--paper-400)", fontSize: "14px", maxWidth: "440px", lineHeight: 1.5, margin: 0 }}>
                        This model was removed per review pending authentic CAD sourcing. The curriculum text, part explanations, and AI Tutor remain accessible.
                      </p>
                      <div style={{ marginTop: "12px" }}>
                        <Link to="/" style={{ color: "#38BDF8", fontSize: "14px" }}>
                          ← Return to Bench
                        </Link>
                      </div>
                    </GlassPanel>
                  ) : (
                    <ModelViewer
                      modelUrl={topic.modelUrl}
                      parts={topic.parts}
                      selectedPartId={selectedPartId}
                      onPartSelect={handleSelectPart}
                      discipline={topic.discipline}
                      autoRotate={topic.autoRotate}
                      animation={topic.animation}
                      hiddenPartIds={hiddenPartIds}
                      onToggleVisibility={handleToggleVisibility}
                      onIsolatePart={handleIsolatePart}
                      onShowAllParts={handleShowAllParts}
                    />
                  )}

                  {/* Component Hierarchy & Interactive Hotspot Checklist */}
                  <div
                    className="glass-surface"
                    style={{
                      padding: "20px",
                      borderRadius: "16px",
                      background: "rgba(15, 23, 42, 0.7)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "16px",
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "var(--paper-400)",
                          textTransform: "uppercase",
                          letterSpacing: "0.5px",
                        }}
                      >
                        Assembly Components & Pins
                      </span>

                      {hiddenPartIds.length > 0 && (
                        <button
                          onClick={handleShowAllParts}
                          className="glass-control"
                          style={{
                            padding: "3px 10px",
                            fontSize: "11px",
                            color: "#38BDF8",
                          }}
                        >
                          Show All Parts
                        </button>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      {topic.parts.map((p, idx) => {
                        const isSel = p.id === selectedPartId;
                        const isHidden = hiddenPartIds.includes(p.id);
                        const isInspected = inspectedPartIds.has(p.id);

                        return (
                          <div
                            key={p.id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              padding: "8px 14px",
                              borderRadius: "10px",
                              backgroundColor: isSel
                                ? "rgba(56, 189, 248, 0.15)"
                                : isHidden
                                ? "rgba(10, 15, 26, 0.4)"
                                : "rgba(255, 255, 255, 0.03)",
                              border: isSel
                                ? "1px solid rgba(56, 189, 248, 0.5)"
                                : "1px solid rgba(255, 255, 255, 0.06)",
                              opacity: isHidden ? 0.45 : 1.0,
                              transition: "all 140ms ease",
                            }}
                          >
                            {/* Part Name & Selector */}
                            <button
                              onClick={() => handleSelectPart(p.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: isSel ? "#38BDF8" : "#F8FAFC",
                                fontWeight: isSel ? 700 : 500,
                                fontSize: "14px",
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: "10px",
                                textAlign: "left",
                                flex: 1,
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  width: "18px",
                                  height: "18px",
                                  borderRadius: "50%",
                                  background: isInspected
                                    ? "rgba(16, 185, 129, 0.2)"
                                    : "rgba(255, 255, 255, 0.08)",
                                  color: isInspected ? "#10B981" : "var(--paper-400)",
                                  fontSize: "10px",
                                  fontWeight: 700,
                                  fontFamily: "var(--font-mono)",
                                }}
                              >
                                {isInspected ? "✓" : idx + 1}
                              </span>
                              <span>{p.name}</span>
                            </button>

                            {/* Visibility & Isolate Controls */}
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <button
                                onClick={() => handleToggleVisibility(p.id)}
                                title={isHidden ? "Show component" : "Hide component"}
                                className="glass-control"
                                style={{
                                  padding: "3px 8px",
                                  fontSize: "11px",
                                  background: "none",
                                  border: "none",
                                  color: isHidden ? "var(--paper-500)" : "var(--paper-300)",
                                }}
                              >
                                {isHidden ? "🙈 Hidden" : "👁 Visible"}
                              </button>

                              <button
                                onClick={() => handleIsolatePart(p.id)}
                                title="Isolate this component"
                                className="glass-control"
                                style={{
                                  padding: "3px 8px",
                                  fontSize: "11px",
                                  fontFamily: "var(--font-mono)",
                                  color: isSel ? "#38BDF8" : "var(--paper-400)",
                                  borderColor: isSel ? "rgba(56, 189, 248, 0.3)" : "rgba(255, 255, 255, 0.08)",
                                }}
                              >
                                Isolate
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right Column: Margin Notes & AI Tutor */}
                <div>
                  <MarginNotes
                    topicId={topic.id}
                    topicName={topic.name}
                    selectedPart={selectedPart}
                    partNumber={selectedPartIndex !== -1 ? selectedPartIndex + 1 : null}
                    totalParts={topic.parts.length}
                  />
                </div>
              </div>
            </>
          )}
        </StateView>
      </main>
    </div>
  );
}
