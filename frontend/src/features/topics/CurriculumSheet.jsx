import React, { useState } from "react";
import { Link } from "react-router-dom";
import { getCatalogNumber, getDisciplineColor } from "../../shared/helpers";
import { playClickSound } from "../../shared/audio";
import { IconCheck, IconPin } from "../../shared/Icons";

export default function CurriculumSheet({ topics = [], masteryMap = {} }) {
  const [filterStatus, setFilterStatus] = useState("all"); // "all", "solved", "unsolved"
  const [searchFilter, setSearchFilter] = useState("");

  const filteredTopics = topics.filter((t) => {
    const mastery = masteryMap[t.id];
    const isSolved = mastery && mastery.bestPercentage >= 80;

    if (filterStatus === "solved" && !isSolved) return false;
    if (filterStatus === "unsolved" && isSolved) return false;

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      return (
        t.name.toLowerCase().includes(q) ||
        t.discipline.toLowerCase().includes(q) ||
        (t.description && t.description.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalCount = topics.length;
  const solvedCount = topics.filter((t) => masteryMap[t.id]?.bestPercentage >= 80).length;
  const progressPercent = totalCount > 0 ? Math.round((solvedCount / totalCount) * 100) : 0;

  return (
    <div className="glass-surface" style={{ padding: "24px", borderRadius: "16px", marginTop: "16px" }}>
      {/* Header & Metric bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          marginBottom: "20px",
          paddingBottom: "16px",
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <div>
          <h2 style={{ fontSize: "20px", color: "#F8FAFC", marginBottom: "4px" }}>
            Engineering Core Sheet
          </h2>
          <p style={{ fontSize: "14px", color: "var(--paper-400)" }}>
            Curated 22-specimen roadmap covering mechanical mechanisms, AI silicon, and aerospace propulsion.
          </p>
        </div>

        {/* Progress Metric */}
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--paper-400)" }}>
              ROADMAP PROGRESS
            </div>
            <div style={{ fontSize: "16px", fontWeight: 700, color: "#38BDF8" }}>
              {solvedCount} / {totalCount} ({progressPercent}%)
            </div>
          </div>

          <div
            style={{
              width: "120px",
              height: "8px",
              background: "rgba(255, 255, 255, 0.08)",
              borderRadius: "4px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: "100%",
                background: "linear-gradient(90deg, #06B6D4, #10B981)",
                transition: "width 300ms ease",
              }}
            />
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          marginBottom: "16px",
        }}
      >
        <div style={{ display: "flex", gap: "8px" }}>
          {[
            { id: "all", label: "All Specimens" },
            { id: "solved", label: "Mastered (≥80%)" },
            { id: "unsolved", label: "Pending" },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={() => {
                playClickSound();
                setFilterStatus(btn.id);
              }}
              className="glass-control"
              style={{
                padding: "6px 14px",
                fontSize: "12px",
                fontWeight: filterStatus === btn.id ? 700 : 500,
                background: filterStatus === btn.id ? "rgba(56, 189, 248, 0.18)" : "rgba(255, 255, 255, 0.05)",
                borderColor: filterStatus === btn.id ? "rgba(56, 189, 248, 0.4)" : "rgba(255, 255, 255, 0.08)",
                color: filterStatus === btn.id ? "#38BDF8" : "var(--paper-300)",
              }}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchFilter}
          onChange={(e) => setSearchFilter(e.target.value)}
          placeholder="Filter sheet by mechanism or discipline..."
          style={{
            padding: "8px 14px",
            fontSize: "13px",
            borderRadius: "8px",
            background: "rgba(10, 15, 26, 0.6)",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            color: "#F8FAFC",
            outline: "none",
            width: "280px",
          }}
        />
      </div>

      {/* Sheet Table */}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid rgba(255, 255, 255, 0.12)", color: "var(--paper-400)", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
              <th style={{ padding: "12px 14px", width: "48px" }}>STATUS</th>
              <th style={{ padding: "12px 14px", width: "70px" }}>REF</th>
              <th style={{ padding: "12px 14px" }}>SPECIMEN & ASSEMBLY</th>
              <th style={{ padding: "12px 14px", width: "180px" }}>DISCIPLINE</th>
              <th style={{ padding: "12px 14px", width: "110px" }}>HOTSPOTS</th>
              <th style={{ padding: "12px 14px", width: "120px" }}>QUIZ BEST</th>
              <th style={{ padding: "12px 14px", width: "140px", textAlign: "right" }}>ACTION</th>
            </tr>
          </thead>
          <tbody>
            {filteredTopics.map((topic, index) => {
              const mastery = masteryMap[topic.id];
              const isMastered = mastery && mastery.bestPercentage >= 80;
              const hasAttempt = mastery && mastery.attempts > 0;
              const discColor = getDisciplineColor(topic.discipline);
              const catNum = getCatalogNumber(topic.id, index);

              return (
                <tr
                  key={topic.id}
                  style={{
                    borderBottom: "1px solid rgba(255, 255, 255, 0.05)",
                    transition: "background 120ms ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(56, 189, 248, 0.04)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  {/* Status icon */}
                  <td style={{ padding: "14px" }}>
                    {isMastered ? (
                      <span
                        title="Mastered (Score ≥80%)"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          background: "rgba(16, 185, 129, 0.2)",
                          color: "#10B981",
                          fontSize: "12px",
                          fontWeight: 700,
                        }}
                      >
                        <IconCheck size={12} />
                      </span>
                    ) : hasAttempt ? (
                      <span
                        title="In progress"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          background: "rgba(245, 158, 11, 0.2)",
                          color: "#F59E0B",
                          fontSize: "11px",
                        }}
                      >
                        ●
                      </span>
                    ) : (
                      <span
                        title="Unread"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "22px",
                          height: "22px",
                          borderRadius: "50%",
                          background: "rgba(255, 255, 255, 0.06)",
                          color: "var(--paper-500)",
                          fontSize: "11px",
                        }}
                      >
                        ○
                      </span>
                    )}
                  </td>

                  {/* Catalog Ref */}
                  <td style={{ padding: "14px", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--paper-400)" }}>
                    {catNum}
                  </td>

                  {/* Specimen Title & Subtitle */}
                  <td style={{ padding: "14px" }}>
                    <Link
                      to={`/topics/${topic.id}`}
                      onClick={playClickSound}
                      style={{
                        fontSize: "15px",
                        fontWeight: 600,
                        color: "#F8FAFC",
                        display: "block",
                        marginBottom: "2px",
                      }}
                    >
                      {topic.name}
                    </Link>
                    <div style={{ fontSize: "12px", color: "var(--paper-400)", display: "flex", gap: "10px" }}>
                      <span>{topic.triangleCount || "CAD"} tris</span>
                      <span>•</span>
                      <span>{topic.status === "ready" ? "Authentic CAD" : "Preview"}</span>
                    </div>
                  </td>

                  {/* Discipline */}
                  <td style={{ padding: "14px" }}>
                    <span
                      style={{
                        fontSize: "12px",
                        fontWeight: 500,
                        padding: "3px 8px",
                        borderRadius: "999px",
                        background: `${discColor}18`,
                        border: `1px solid ${discColor}40`,
                        color: discColor,
                      }}
                    >
                      {topic.discipline}
                    </span>
                  </td>

                  {/* Hotspots */}
                  <td style={{ padding: "14px", fontFamily: "var(--font-mono)", fontSize: "13px", color: "var(--paper-300)" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <IconPin size={13} />
                      <span>{topic.partsCount || topic.parts?.length || 0}</span>
                    </span>
                  </td>

                  {/* Quiz Best */}
                  <td style={{ padding: "14px" }}>
                    {hasAttempt ? (
                      <span
                        style={{
                          fontFamily: "var(--font-mono)",
                          fontSize: "13px",
                          fontWeight: 700,
                          color: isMastered ? "#10B981" : "#F59E0B",
                        }}
                      >
                        {mastery.bestPercentage}%
                      </span>
                    ) : (
                      <span style={{ color: "var(--paper-500)", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
                        --
                      </span>
                    )}
                  </td>

                  {/* Action */}
                  <td style={{ padding: "14px", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "8px" }}>
                      <Link
                        to={`/topics/${topic.id}`}
                        onClick={playClickSound}
                        className="glass-control"
                        style={{
                          padding: "5px 12px",
                          fontSize: "12px",
                          fontWeight: 600,
                          background: "rgba(56, 189, 248, 0.12)",
                          color: "#38BDF8",
                          borderColor: "rgba(56, 189, 248, 0.3)",
                        }}
                      >
                        Inspect
                      </Link>
                      <Link
                        to={`/topics/${topic.id}/quiz`}
                        onClick={playClickSound}
                        className="glass-control"
                        style={{
                          padding: "5px 10px",
                          fontSize: "12px",
                          color: "var(--paper-300)",
                        }}
                        title="Take quiz"
                      >
                        Quiz
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

