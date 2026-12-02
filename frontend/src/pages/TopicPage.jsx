import React, { useState, useEffect, useCallback } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import ModelViewer from "../features/viewer/ModelViewer";
import MarginNotes from "../features/viewer/MarginNotes";
import GlassPanel from "../shared/GlassPanel";
import StateView from "../shared/StateView";
import { fetchTopicById } from "../api/topics";
import { useLoyalty } from "../shared/LoyaltyContext";
import { playClickSound } from "../shared/audio";
import { IconCamera, IconCheck, IconEye, IconEyeOff } from "../shared/Icons";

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
        const firstId =
          initialHighlightPart && data.parts.some((p) => p.id === initialHighlightPart)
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

  const handleSelectPart = useCallback(
    (partId) => {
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
    },
    [triggerReward]
  );

  const handleToggleVisibility = useCallback((partId) => {
    playClickSound();
    setHiddenPartIds((prev) =>
      prev.includes(partId) ? prev.filter((i) => i !== partId) : [...prev, partId]
    );
  }, []);

  const handleIsolatePart = useCallback(
    (partId) => {
      if (!topic || !topic.parts) return;
      playClickSound();
      const others = topic.parts.filter((p) => p.id !== partId).map((p) => p.id);
      setHiddenPartIds(others);
      setSelectedPartId(partId);
    },
    [topic]
  );

  const handleShowAllParts = useCallback(() => {
    playClickSound();
    setHiddenPartIds([]);
  }, []);

  const selectedPart = topic?.parts?.find((p) => p.id === selectedPartId) || null;
  const selectedPartIndex = topic?.parts?.findIndex((p) => p.id === selectedPartId);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/" backLabel="Topics" title={topic?.name} />

      <main
        className="page-enter"
        style={{ maxWidth: "1400px", margin: "0 auto", padding: "var(--space-5)", width: "100%", flex: 1 }}
      >
        <StateView
          loading={loading}
          error={error}
          onRetry={loadTopic}
          emptyMessage="This topic is not available."
          emptyAction={<Link to="/" style={{ color: "var(--accent)" }}>Return to Topics</Link>}
        >
          {topic && (
            <>
              {fromScanner && (
                <div style={{ marginBottom: "var(--space-3)" }}>
                  <span className="badge-pill badge-success">
                    <IconCamera size={13} />
                    <span>Matched from diagram scan</span>
                  </span>
                </div>
              )}

              <div className="topic-detail-grid">
                {/* Left Column: Larger 3D Viewer & Part List */}
                <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                  {topic.status === "not_in_demo" ? (
                    <GlassPanel
                      style={{
                        padding: "var(--space-6)",
                        minHeight: "420px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        textAlign: "center",
                        gap: "var(--space-3)",
                      }}
                    >
                      <h3 style={{ fontSize: "18px", color: "var(--text)", margin: 0 }}>
                        3D Preview Unavailable
                      </h3>
                      <p style={{ color: "var(--text-muted)", fontSize: "14px", maxWidth: "420px", margin: 0 }}>
                        The part explanations and AI Tutor remain available on the right.
                      </p>
                      <Link to="/" style={{ color: "var(--accent)", fontSize: "14px" }}>
                        Return to Topics
                      </Link>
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

                  {/* Compact Component List */}
                  <div
                    className="glass-surface"
                    style={{
                      padding: "var(--space-4)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "var(--space-3)",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 600,
                          color: "var(--text-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        Components ({inspectedPartIds.size}/{topic.parts.length} inspected)
                      </span>

                      {hiddenPartIds.length > 0 && (
                        <button
                          onClick={handleShowAllParts}
                          className="glass-control"
                          style={{
                            padding: "4px 10px",
                            fontSize: "12px",
                            color: "var(--accent-hover)",
                          }}
                        >
                          Show All
                        </button>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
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
                              padding: "8px 12px",
                              borderRadius: "var(--radius)",
                              backgroundColor: isSel
                                ? "var(--accent-soft)"
                                : isHidden
                                ? "var(--surface-0)"
                                : "var(--surface-2)",
                              border: isSel
                                ? "1px solid var(--accent)"
                                : "1px solid var(--border)",
                              opacity: isHidden ? 0.45 : 1.0,
                              transition: "all var(--transition-fast)",
                            }}
                          >
                            <button
                              onClick={() => handleSelectPart(p.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: isSel ? "var(--accent-hover)" : "var(--text)",
                                fontWeight: isSel ? 600 : 500,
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
                                  width: "20px",
                                  height: "20px",
                                  borderRadius: "50%",
                                  background: isInspected
                                    ? "var(--success-soft)"
                                    : "rgba(255, 255, 255, 0.06)",
                                  color: isInspected ? "#34d399" : "var(--text-muted)",
                                  fontSize: "11px",
                                  fontWeight: 700,
                                }}
                              >
                                {isInspected ? <IconCheck size={12} /> : idx + 1}
                              </span>
                              <span>{p.name}</span>
                            </button>

                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <button
                                onClick={() => handleToggleVisibility(p.id)}
                                title={isHidden ? "Show component" : "Hide component"}
                                className="glass-control"
                                style={{
                                  padding: "4px 8px",
                                  fontSize: "12px",
                                  background: "transparent",
                                  border: "none",
                                  color: isHidden ? "var(--text-muted)" : "var(--text-secondary)",
                                }}
                              >
                                {isHidden ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                              </button>

                              <button
                                onClick={() => handleIsolatePart(p.id)}
                                title="Isolate this component"
                                className="glass-control"
                                style={{
                                  padding: "4px 8px",
                                  fontSize: "11px",
                                  color: isSel ? "var(--accent-hover)" : "var(--text-muted)",
                                  borderColor: isSel ? "rgba(245, 158, 11, 0.35)" : "var(--border)",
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

                {/* Right Column: Compact Margin Notes & AI Tutor */}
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
