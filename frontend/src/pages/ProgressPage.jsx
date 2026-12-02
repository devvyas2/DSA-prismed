import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import StateView from "../shared/StateView";
import { fetchProgressSummary } from "../api/progress";
import { fetchTopics } from "../api/topics";
import { useLoyalty } from "../shared/LoyaltyContext";
import { getDisciplineColor, getCatalogNumber } from "../shared/helpers";
import { playClickSound } from "../shared/audio";
import { IconAward, IconBook, IconCamera, IconCheck, IconFlame, IconPin, IconTarget, IconZap } from "../shared/Icons";

export default function ProgressPage() {
  const [summary, setSummary] = useState(null);
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tabFilter, setTabFilter] = useState("all"); // "all", "mastered", "pending"

  const { loyalty } = useLoyalty();

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [prog, topicsList] = await Promise.all([
          fetchProgressSummary().catch(() => ({ totalAttempts: 0, mastery: [] })),
          fetchTopics({ include_all: true }).catch(() => []),
        ]);
        if (isMounted) {
          setSummary(prog);
          setTopics(topicsList || []);
        }
      } catch (err) {
        if (isMounted) setError(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, []);

  const masteryMap = {};
  (summary?.mastery || []).forEach((m) => {
    masteryMap[m.topicId] = m;
  });

  const totalTopics = topics.length;
  const solvedCount = Object.values(masteryMap).filter((m) => m.bestPercentage >= 80).length;
  const inProgressCount = Object.values(masteryMap).filter((m) => m.bestPercentage < 80 && m.attempts > 0).length;
  const unattemptedCount = Math.max(0, totalTopics - solvedCount - inProgressCount);

  const filteredTopics = topics.filter((t) => {
    const m = masteryMap[t.id];
    const isMastered = m && m.bestPercentage >= 80;
    if (tabFilter === "mastered") return isMastered;
    if (tabFilter === "pending") return !isMastered;
    return true;
  });

  const tier = loyalty.tier || {
    rankIndex: 1,
    title: "Apprentice Drafter",
    badge: "📐",
    minSparks: 0,
    nextSparks: 150,
    progressPercent: 33.3,
  };

  // 4-Week Activity blocks (28 days)
  const activityDays = Array.from({ length: 28 }, (_, i) => {
    const isToday = i === 27;
    const isYesterday = i === 26;
    let level = 0;
    if (isToday) level = loyalty.dailyTargetCompleted ? 3 : 2;
    else if (isYesterday && loyalty.streak >= 2) level = 2;
    else if (i >= 24 && loyalty.streak >= (27 - i + 1)) level = 1;
    return { day: i + 1, level, isToday };
  });

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--bench-950)" }}>
      <HeaderBar backTo="/" backLabel="Bench" title="Student Engineering Telemetry" />

      <main style={{ maxWidth: "1200px", margin: "0 auto", padding: "28px 20px", width: "100%", flex: 1 }}>
        {/* Top Profile & Statistics Dashboard (takeUforward Style) */}
        <section
          className="glass-surface-strong"
          style={{
            padding: "28px",
            borderRadius: "18px",
            marginBottom: "24px",
            border: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          {/* Header Row: Rank Badge & Streak */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
              marginBottom: "20px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "12px",
                  background: "linear-gradient(135deg, rgba(6, 182, 212, 0.25), rgba(59, 130, 246, 0.25))",
                  border: "1px solid rgba(56, 189, 248, 0.5)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "26px",
                  boxShadow: "0 0 20px rgba(6, 182, 212, 0.2)",
                }}
              >
                {tier.badge}
              </div>

              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <h1 style={{ fontSize: "22px", fontWeight: 800, color: "#F8FAFC", margin: 0 }}>
                    {tier.title}
                  </h1>
                  <span
                    className="badge-pill badge-cyan"
                    style={{ fontSize: "11px", padding: "2px 8px" }}
                  >
                    Tier {tier.rankIndex} of 6
                  </span>
                </div>
                <p style={{ fontSize: "12px", color: "var(--paper-400)", fontFamily: "var(--font-mono)", margin: "4px 0 0 0" }}>
                  Anonymous Session • Local Data Persistence
                </p>
              </div>
            </div>

            {/* Daily Streak & Goal Status */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                className="badge-pill badge-streak"
                style={{ fontSize: "13px", padding: "6px 14px", borderRadius: "10px" }}
              >
                <IconFlame size={15} style={{ color: "var(--accent)" }} />
                <span>
                  <strong>{loyalty.streak} Day Streak</strong> (Best: {loyalty.longestStreak}d)
                </span>
              </div>

              <div
                style={{
                  padding: "6px 12px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  fontWeight: 600,
                  background: loyalty.dailyTargetCompleted ? "rgba(16, 185, 129, 0.15)" : "rgba(255, 255, 255, 0.05)",
                  border: loyalty.dailyTargetCompleted ? "1px solid rgba(16, 185, 129, 0.4)" : "1px solid rgba(255, 255, 255, 0.1)",
                  color: loyalty.dailyTargetCompleted ? "#34D399" : "var(--paper-400)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                {loyalty.dailyTargetCompleted ? (
                  <>
                    <IconCheck size={13} />
                    <span>Daily Goal Done</span>
                  </>
                ) : (
                  "Target: Pass 1 Quiz"
                )}
              </div>
            </div>
          </div>

          {/* XP Sparks Meter */}
          <div style={{ marginBottom: "20px" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
                fontFamily: "var(--font-mono)",
                marginBottom: "6px",
              }}
            >
              <span style={{ color: "#FBBF24", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <IconZap size={13} />
                <span>{loyalty.sparks} XP</span>
              </span>
              <span style={{ color: "var(--paper-400)" }}>
                {tier.nextSparks
                  ? `${tier.nextSparks - loyalty.sparks} XP to next tier (${tier.progressPercent}%)`
                  : "Maximum Rank Achieved"}
              </span>
            </div>

            <div
              style={{
                height: "8px",
                background: "rgba(255, 255, 255, 0.08)",
                borderRadius: "4px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${tier.progressPercent}%`,
                  height: "100%",
                  background: "linear-gradient(90deg, #F59E0B 0%, #38BDF8 100%)",
                  boxShadow: "0 0 12px rgba(245, 158, 11, 0.4)",
                  transition: "width 300ms ease",
                }}
              />
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "12px",
            }}
          >
            {[
              { label: "Specimens Mastered", value: `${solvedCount} / ${totalTopics || 22}`, icon: <IconTarget size={16} />, color: "#10B981" },
              { label: "Hotspots Inspected", value: loyalty.hotspotsInspected || 0, icon: <IconPin size={16} />, color: "#38BDF8" },
              { label: "AI Tutor Inquiries", value: loyalty.tutorQueries || 0, icon: <IconZap size={16} />, color: "#8B5CF6" },
              { label: "CV Scans Matched", value: loyalty.scannerMatches || 0, icon: <IconCamera size={16} />, color: "#F59E0B" },
              { label: "Total Quiz Runs", value: summary?.totalAttempts || 0, icon: <IconBook size={16} />, color: "var(--paper-300)" },
            ].map((stat, idx) => (
              <div
                key={idx}
                className="glass-card"
                style={{
                  padding: "12px 16px",
                  background: "rgba(10, 15, 26, 0.65)",
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                  <span>{stat.icon}</span>
                  <span style={{ fontSize: "11px", color: "var(--paper-400)", fontFamily: "var(--font-mono)" }}>
                    {stat.label}
                  </span>
                </div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: stat.color }}>
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 2-Column Section: 4-Week Heatmap & Badges Cabinet */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "20px",
            marginBottom: "24px",
          }}
        >
          {/* Left: 4-Week Activity Heatmap */}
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
                marginBottom: "14px",
              }}
            >
              <div>
                <h3 style={{ fontSize: "15px", fontWeight: 700, color: "#F8FAFC", margin: 0 }}>
                  Study Consistency (4-Week Grid)
                </h3>
                <p style={{ fontSize: "12px", color: "var(--paper-400)", margin: "2px 0 0 0" }}>
                  Daily cadence builds spatial muscle memory.
                </p>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "var(--paper-400)", fontFamily: "var(--font-mono)" }}>
                <span>Less</span>
                <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "rgba(255,255,255,0.06)" }} />
                <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "rgba(16, 185, 129, 0.35)" }} />
                <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "#10B981" }} />
                <span>More</span>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gap: "8px",
                maxWidth: "280px",
              }}
            >
              {activityDays.map((d) => {
                const bg =
                  d.level === 3
                    ? "#10B981"
                    : d.level === 2
                    ? "rgba(16, 185, 129, 0.65)"
                    : d.level === 1
                    ? "rgba(16, 185, 129, 0.25)"
                    : "rgba(255, 255, 255, 0.06)";

                return (
                  <div
                    key={d.day}
                    title={`Day ${d.day}: ${d.level > 0 ? "Active study day" : "No activity"}`}
                    style={{
                      aspectRatio: "1/1",
                      borderRadius: "4px",
                      background: bg,
                      border: d.isToday ? "1px solid #38BDF8" : "none",
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* Right: Badges Showcase Cabinet */}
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
                marginBottom: "14px",
              }}
            >
              <h3 style={{ fontSize: "15px", fontWeight: 700, color: "#F8FAFC", margin: 0 }}>
                Badges & Credentials ({loyalty.badges?.filter((b) => b.isUnlocked).length || 1}/8)
              </h3>
              <span style={{ fontSize: "11px", color: "var(--accent)", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <IconZap size={12} />
                <span>Auto-Unlock</span>
              </span>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
                gap: "10px",
                maxHeight: "135px",
                overflowY: "auto",
              }}
            >
              {(loyalty.badges || []).map((b) => (
                <div
                  key={b.id}
                  className="glass-card"
                  title={`${b.title}: ${b.description}`}
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    background: b.isUnlocked ? "rgba(16, 185, 129, 0.12)" : "rgba(10, 15, 26, 0.5)",
                    border: b.isUnlocked ? "1px solid rgba(16, 185, 129, 0.35)" : "1px solid rgba(255, 255, 255, 0.05)",
                    opacity: b.isUnlocked ? 1.0 : 0.45,
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span style={{ color: b.isUnlocked ? "#34D399" : "var(--text-muted)", display: "flex" }}>
                    <IconAward size={16} />
                  </span>
                  <div style={{ overflow: "hidden" }}>
                    <div
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        color: b.isUnlocked ? "#34D399" : "var(--paper-300)",
                        whiteSpace: "nowrap",
                        textOverflow: "ellipsis",
                        overflow: "hidden",
                      }}
                    >
                      {b.title}
                    </div>
                    <div style={{ fontSize: "9px", fontFamily: "var(--font-mono)", color: b.isUnlocked ? "#10B981" : "var(--paper-500)" }}>
                      {b.isUnlocked ? "EARNED" : "LOCKED"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Detailed Topic Mastery Syllabus (Neat takeUforward / LeetCode Table) */}
        <section
          className="glass-surface"
          style={{
            padding: "24px",
            borderRadius: "18px",
            background: "rgba(15, 23, 42, 0.75)",
          }}
        >
          {/* Table Header & Tabs */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "14px",
              marginBottom: "16px",
              paddingBottom: "14px",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#F8FAFC", margin: 0 }}>
                Specimen Syllabus & Mastery Tracker
              </h2>
              <p style={{ fontSize: "13px", color: "var(--paper-400)", margin: "4px 0 0 0" }}>
                Complete knowledge quizzes with ≥80% score to turn indicators green and unlock credentials.
              </p>
            </div>

            {/* Filter Tabs */}
            <div style={{ display: "flex", gap: "6px" }}>
              {[
                { id: "all", label: `All (${totalTopics || 22})` },
                { id: "mastered", label: `Mastered (${solvedCount})` },
                { id: "pending", label: `Pending (${unattemptedCount + inProgressCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    playClickSound();
                    setTabFilter(tab.id);
                  }}
                  className="glass-control"
                  style={{
                    padding: "5px 12px",
                    fontSize: "12px",
                    fontWeight: tabFilter === tab.id ? 700 : 500,
                    background: tabFilter === tab.id ? "rgba(56, 189, 248, 0.18)" : "rgba(255, 255, 255, 0.04)",
                    borderColor: tabFilter === tab.id ? "rgba(56, 189, 248, 0.4)" : "rgba(255, 255, 255, 0.08)",
                    color: tabFilter === tab.id ? "#38BDF8" : "var(--paper-300)",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <StateView
            loading={loading}
            error={error}
            isEmpty={!loading && !error && filteredTopics.length === 0}
            emptyMessage="No specimens match the selected filter."
          >
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr
                    style={{
                      borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                      color: "var(--paper-400)",
                      fontSize: "11px",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    <th style={{ padding: "10px 12px", width: "40px" }}>STATUS</th>
                    <th style={{ padding: "10px 12px", width: "60px" }}>ID</th>
                    <th style={{ padding: "10px 12px" }}>SPECIMEN NAME</th>
                    <th style={{ padding: "10px 12px", width: "180px" }}>DISCIPLINE</th>
                    <th style={{ padding: "10px 12px", width: "110px" }}>ATTEMPTS</th>
                    <th style={{ padding: "10px 12px", width: "130px" }}>BEST SCORE</th>
                    <th style={{ padding: "10px 12px", width: "160px", textAlign: "right" }}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTopics.map((topic, idx) => {
                    const mastery = masteryMap[topic.id];
                    const isMastered = mastery && mastery.bestPercentage >= 80;
                    const hasAttempt = mastery && mastery.attempts > 0;
                    const catNum = getCatalogNumber(topic.id, idx);
                    const discColor = getDisciplineColor(topic.discipline);

                    return (
                      <tr
                        key={topic.id}
                        style={{
                          borderBottom: "1px solid rgba(255, 255, 255, 0.04)",
                          transition: "background 100ms ease",
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(56, 189, 248, 0.04)")}
                        onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                      >
                        {/* Status Icon */}
                        <td style={{ padding: "12px" }}>
                          {isMastered ? (
                            <span
                              title="Mastered (≥80%)"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "20px",
                                height: "20px",
                                borderRadius: "50%",
                                background: "rgba(16, 185, 129, 0.2)",
                                color: "#10B981",
                                fontSize: "11px",
                                fontWeight: 700,
                              }}
                            >
                              ✓
                            </span>
                          ) : hasAttempt ? (
                            <span
                              title="In progress"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "20px",
                                height: "20px",
                                borderRadius: "50%",
                                background: "rgba(245, 158, 11, 0.2)",
                                color: "#F59E0B",
                                fontSize: "10px",
                              }}
                            >
                              ●
                            </span>
                          ) : (
                            <span
                              title="Pending study"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "20px",
                                height: "20px",
                                borderRadius: "50%",
                                background: "rgba(255, 255, 255, 0.06)",
                                color: "var(--paper-500)",
                                fontSize: "10px",
                              }}
                            >
                              ○
                            </span>
                          )}
                        </td>

                        {/* ID Ref */}
                        <td style={{ padding: "12px", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--paper-400)" }}>
                          {catNum}
                        </td>

                        {/* Name */}
                        <td style={{ padding: "12px" }}>
                          <Link
                            to={`/topics/${topic.id}`}
                            onClick={playClickSound}
                            style={{
                              fontSize: "14px",
                              fontWeight: 600,
                              color: "#F8FAFC",
                              display: "block",
                            }}
                          >
                            {topic.name}
                          </Link>
                        </td>

                        {/* Discipline */}
                        <td style={{ padding: "12px" }}>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 500,
                              padding: "2px 8px",
                              borderRadius: "999px",
                              background: `${discColor}15`,
                              border: `1px solid ${discColor}35`,
                              color: discColor,
                            }}
                          >
                            {topic.discipline}
                          </span>
                        </td>

                        {/* Attempts */}
                        <td style={{ padding: "12px", fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--paper-400)" }}>
                          {hasAttempt ? `${mastery.attempts} attempt${mastery.attempts > 1 ? "s" : ""}` : "—"}
                        </td>

                        {/* Best Score with mini bar */}
                        <td style={{ padding: "12px" }}>
                          {hasAttempt ? (
                            <div>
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
                              <div
                                style={{
                                  height: "3px",
                                  width: "70px",
                                  background: "rgba(255, 255, 255, 0.08)",
                                  borderRadius: "2px",
                                  marginTop: "4px",
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${mastery.bestPercentage}%`,
                                    background: isMastered ? "#10B981" : "#F59E0B",
                                  }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span style={{ fontSize: "12px", fontFamily: "var(--font-mono)", color: "var(--paper-500)" }}>
                              0%
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td style={{ padding: "12px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <Link
                              to={`/topics/${topic.id}`}
                              onClick={playClickSound}
                              className="glass-control"
                              style={{
                                padding: "4px 10px",
                                fontSize: "11px",
                                fontWeight: 600,
                                color: "#38BDF8",
                                background: "rgba(56, 189, 248, 0.1)",
                                borderColor: "rgba(56, 189, 248, 0.25)",
                              }}
                            >
                              Inspect
                            </Link>

                            <Link
                              to={`/topics/${topic.id}/quiz`}
                              onClick={playClickSound}
                              className="glass-control"
                              style={{
                                padding: "4px 10px",
                                fontSize: "11px",
                                color: "var(--paper-200)",
                              }}
                            >
                              {hasAttempt ? "Retake" : "Quiz"}
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </StateView>
        </section>
      </main>
    </div>
  );
}
