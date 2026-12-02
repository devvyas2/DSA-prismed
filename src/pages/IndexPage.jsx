import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import DisciplineChip from "../features/topics/DisciplineChip";
import SpecimenCard from "../features/topics/SpecimenCard";
import CurriculumSheet from "../features/topics/CurriculumSheet";
import ThreeHeroCanvas from "../components/ThreeHeroCanvas";
import StateView from "../shared/StateView";
import { fetchTopics } from "../api/topics";
import { fetchProgressSummary } from "../api/progress";
import { useLoyalty } from "../shared/LoyaltyContext";
import { playClickSound } from "../shared/audio";

const DISCIPLINES = [
  "All",
  "Data Structures & Algorithms",
  "Electrical Engineering",
  "Aerospace Engineering",
  "Biomedical Engineering",
  "Astrophysics & Aerospace",
  "Computer Science",
  "AI & Hardware Engineering",
  "Mechanical Engineering",
  "Civil Engineering",
  "Mechatronics & Robotics",
];

export default function IndexPage() {
  const [topics, setTopics] = useState([]);
  const [allTopics, setAllTopics] = useState([]);
  const [masteryMap, setMasteryMap] = useState({});
  const [selectedDiscipline, setSelectedDiscipline] = useState("All");
  const [viewMode, setViewMode] = useState("grid"); // "grid" or "sheet"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const location = useLocation();
  const { loyalty } = useLoyalty();

  // If URL has #sheet, open sheet view
  useEffect(() => {
    if (location.hash === "#sheet") {
      setViewMode("sheet");
    }
  }, [location.hash]);

  const loadTopics = async (disciplineFilter) => {
    setLoading(true);
    setError(null);
    try {
      const filters = disciplineFilter && disciplineFilter !== "All" ? { discipline: disciplineFilter } : {};
      const [topicsData, allTopicsData, progressData] = await Promise.all([
        fetchTopics(filters),
        fetchTopics({ include_all: true }),
        fetchProgressSummary().catch(() => null),
      ]);

      setTopics(topicsData || []);
      setAllTopics(allTopicsData || []);

      if (progressData && progressData.mastery) {
        const map = {};
        progressData.mastery.forEach((m) => {
          map[m.topicId] = m;
        });
        setMasteryMap(map);
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTopics(selectedDiscipline);
  }, [selectedDiscipline]);

  // Count specimens per discipline
  const getDisciplineCount = (disc) => {
    if (disc === "All") return allTopics.length;
    return allTopics.filter((t) => t.discipline === disc).length;
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar />

      <main style={{ maxWidth: "1400px", margin: "0 auto", padding: "32px 24px", width: "100%", flex: 1 }}>
        {/* Modern TakeUForward / TLE Inspired Hero */}
        <section
          className="glass-surface-strong"
          style={{
            position: "relative",
            borderRadius: "24px",
            padding: "40px 44px",
            marginBottom: "36px",
            overflow: "hidden",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            boxShadow: "0 25px 60px -20px rgba(0, 0, 0, 0.7), 0 0 40px rgba(56, 189, 248, 0.08)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.2fr 0.8fr",
              gap: "32px",
              alignItems: "center",
              position: "relative",
              zIndex: 2,
            }}
          >
            {/* Left Column: Mission & Telemetry */}
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                <span
                  style={{
                    background: "rgba(56, 189, 248, 0.12)",
                    border: "1px solid rgba(56, 189, 248, 0.3)",
                    color: "#38BDF8",
                    padding: "4px 12px",
                    borderRadius: "999px",
                    fontSize: "12px",
                    fontWeight: 700,
                    letterSpacing: "0.5px",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  ⚡ SPATIAL ENGINEERING PEDAGOGY
                </span>
                <span
                  style={{
                    color: "var(--paper-400)",
                    fontSize: "12px",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {allTopics.length || 27} 3D Specimens & DSA Models • Interactive Pedagogy
                </span>
              </div>

              <h1
                style={{
                  fontSize: "44px",
                  fontWeight: 800,
                  letterSpacing: "-0.03em",
                  lineHeight: 1.15,
                  marginBottom: "16px",
                  background: "linear-gradient(135deg, #FFFFFF 40%, #94A3B8 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}
              >
                Dismantle the World’s Engineering Systems in 3D.
              </h1>

              <p
                style={{
                  fontSize: "16px",
                  color: "var(--paper-300)",
                  lineHeight: 1.6,
                  maxWidth: "600px",
                  marginBottom: "28px",
                }}
              >
                Replace static textbook figures with real-time 3D assemblies. Explore coordinate-anchored pins,
                solve technical quizzes with distractor rationales, and interrogate an AI tutor grounded in governing equations.
              </p>

              {/* Action Buttons */}
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "14px", marginBottom: "28px" }}>
                <button
                  onClick={() => {
                    playClickSound();
                    setViewMode("sheet");
                    const el = document.getElementById("catalog-section");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="glass-control glass-btn-primary"
                  style={{ padding: "12px 24px", fontSize: "14px", borderRadius: "10px" }}
                >
                  📑 Open Curriculum Sheet
                </button>

                <Link
                  to="/showcase"
                  onClick={playClickSound}
                  className="glass-control"
                  style={{ padding: "12px 20px", fontSize: "14px", borderRadius: "10px", fontWeight: 600 }}
                >
                  💎 3D Turntable Gallery
                </Link>

                <Link
                  to="/scan"
                  onClick={playClickSound}
                  className="glass-control"
                  style={{
                    padding: "12px 18px",
                    fontSize: "14px",
                    borderRadius: "10px",
                    color: "#34D399",
                    borderColor: "rgba(16, 185, 129, 0.3)",
                  }}
                >
                  📷 Scan Textbook
                </Link>
              </div>

              {/* Student Gamification HUD Card (TLE / TUF Style) */}
              <div
                className="glass-card"
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "14px 20px",
                  background: "rgba(11, 15, 23, 0.75)",
                  border: "1px solid rgba(245, 158, 11, 0.25)",
                  borderRadius: "14px",
                  maxWidth: "580px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  <div
                    style={{
                      width: "42px",
                      height: "42px",
                      borderRadius: "10px",
                      background: "linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(239, 68, 68, 0.2))",
                      border: "1px solid rgba(245, 158, 11, 0.4)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "20px",
                    }}
                  >
                    🔥
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "13px", fontWeight: 700, color: "#F8FAFC" }}>
                        Daily Target: {loyalty.dailyTargetCompleted ? "Completed! ✓" : "Pass 1 Quiz Today"}
                      </span>
                      <span className="badge-pill badge-streak" style={{ fontSize: "11px", padding: "1px 6px" }}>
                        {loyalty.streak}d Streak
                      </span>
                    </div>
                    <div style={{ fontSize: "12px", color: "var(--paper-400)", fontFamily: "var(--font-mono)" }}>
                      Rank: {loyalty.tier?.title} ({loyalty.sparks} Sparks)
                    </div>
                  </div>
                </div>

                <Link
                  to="/progress"
                  onClick={playClickSound}
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#F59E0B",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    background: "rgba(245, 158, 11, 0.12)",
                    border: "1px solid rgba(245, 158, 11, 0.3)",
                  }}
                >
                  View Rank →
                </Link>
              </div>
            </div>

            {/* Right Column: Three.js Interactive Hero Prism */}
            <div style={{ height: "380px", position: "relative" }}>
              <ThreeHeroCanvas />
              <div
                style={{
                  position: "absolute",
                  bottom: "10px",
                  right: "10px",
                  fontSize: "11px",
                  fontFamily: "var(--font-mono)",
                  color: "var(--paper-400)",
                  background: "rgba(9, 13, 20, 0.7)",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  pointerEvents: "none",
                }}
              >
                Interactive R3F Canvas • Move cursor
              </div>
            </div>
          </div>
        </section>

        {/* Catalog & Roadmap Section */}
        <div id="catalog-section">
          {/* Header & View Switcher */}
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
            <div>
              <h2 style={{ fontSize: "26px", fontWeight: 700, color: "#F8FAFC", marginBottom: "4px" }}>
                Specimen Workbench
              </h2>
              <p style={{ fontSize: "14px", color: "var(--paper-400)" }}>
                Select an engineering assembly to load high-resolution 3D CAD meshes and calibrate coordinate pins.
              </p>
            </div>

            {/* View Mode Toggle (Grid vs. Sheet) */}
            <div
              className="glass-surface"
              style={{
                display: "inline-flex",
                padding: "4px",
                borderRadius: "10px",
                background: "rgba(15, 23, 42, 0.7)",
              }}
            >
              <button
                onClick={() => {
                  playClickSound();
                  setViewMode("grid");
                }}
                className="glass-control"
                style={{
                  padding: "6px 14px",
                  fontSize: "12px",
                  fontWeight: viewMode === "grid" ? 700 : 500,
                  background: viewMode === "grid" ? "rgba(56, 189, 248, 0.2)" : "transparent",
                  color: viewMode === "grid" ? "#38BDF8" : "var(--paper-400)",
                  border: "none",
                  borderRadius: "6px",
                }}
              >
                🪟 3D Cards
              </button>
              <button
                onClick={() => {
                  playClickSound();
                  setViewMode("sheet");
                }}
                className="glass-control"
                style={{
                  padding: "6px 14px",
                  fontSize: "12px",
                  fontWeight: viewMode === "sheet" ? 700 : 500,
                  background: viewMode === "sheet" ? "rgba(56, 189, 248, 0.2)" : "transparent",
                  color: viewMode === "sheet" ? "#38BDF8" : "var(--paper-400)",
                  border: "none",
                  borderRadius: "6px",
                }}
              >
                📑 Curriculum Sheet
              </button>
            </div>
          </div>

          {/* Discipline Filter Row */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "8px",
              marginBottom: "24px",
              paddingBottom: "16px",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            {DISCIPLINES.map((disc) => (
              <DisciplineChip
                key={disc}
                label={disc}
                isSelected={selectedDiscipline === disc}
                count={getDisciplineCount(disc)}
                onClick={() => setSelectedDiscipline(disc)}
              />
            ))}
          </div>

          {/* Content rendering: Grid vs Sheet */}
          <StateView
            loading={loading}
            error={error}
            isEmpty={!loading && !error && topics.length === 0}
            emptyMessage="No specimens registered in this discipline yet."
            onRetry={() => loadTopics(selectedDiscipline)}
          >
            {viewMode === "grid" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(360px, 1fr))",
                  gap: "20px",
                }}
              >
                {topics.map((t, idx) => (
                  <SpecimenCard
                    key={t.id}
                    topic={t}
                    index={idx}
                    mastery={masteryMap[t.id]}
                  />
                ))}
              </div>
            ) : (
              <CurriculumSheet topics={topics} masteryMap={masteryMap} />
            )}
          </StateView>
        </div>
      </main>
    </div>
  );
}
