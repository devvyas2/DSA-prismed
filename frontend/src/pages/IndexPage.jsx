import React, { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import DisciplineChip from "../features/topics/DisciplineChip";
import SpecimenCard from "../features/topics/SpecimenCard";
import CurriculumSheet from "../features/topics/CurriculumSheet";
import ThreeHeroCanvas from "../components/ThreeHeroCanvas";
import StateView from "../shared/StateView";
import { fetchTopics } from "../api/topics";
import { fetchProgressSummary } from "../api/progress";
import { playClickSound } from "../shared/audio";
import { IconBook, IconCamera, IconCube, IconLayers, IconSearch, IconX } from "../shared/Icons";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("grid"); // "grid" or "sheet"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const location = useLocation();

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

  const getDisciplineCount = (disc) => {
    if (disc === "All") return allTopics.length;
    return allTopics.filter((t) => t.discipline === disc).length;
  };

  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) =>
        t.name?.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.discipline?.toLowerCase().includes(q)
    );
  }, [topics, searchQuery]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar />

      <main
        className="page-enter"
        style={{ maxWidth: "1400px", margin: "0 auto", padding: "var(--space-6) var(--space-5)", width: "100%", flex: 1 }}
      >
        {/* Hero & Interactive 3D Canvas */}
        <section
          className="glass-surface-strong"
          style={{
            position: "relative",
            borderRadius: "var(--radius)",
            padding: "var(--space-6)",
            marginBottom: "var(--space-6)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "var(--space-6)",
              alignItems: "center",
            }}
          >
            {/* Left Column: Clean Title, 1-sentence Subtitle & Primary Actions */}
            <div>
              <span
                className="badge-pill badge-cyan"
                style={{ marginBottom: "var(--space-4)" }}
              >
                {allTopics.length || 27} Interactive 3D Topics
              </span>

              <h1
                style={{
                  fontSize: "clamp(28px, 4vw, 42px)",
                  fontWeight: 700,
                  letterSpacing: "-0.025em",
                  lineHeight: 1.15,
                  marginBottom: "var(--space-4)",
                  color: "var(--text)",
                }}
              >
                Dismantle the World’s Engineering Systems in 3D.
              </h1>

              <p
                style={{
                  fontSize: "15px",
                  color: "var(--text-muted)",
                  lineHeight: 1.6,
                  maxWidth: "540px",
                  marginBottom: "var(--space-5)",
                }}
              >
                Explore real-time 3D assemblies, inspect key components, and test your understanding with an equation-grounded AI tutor.
              </p>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-3)" }}>
                <button
                  onClick={() => {
                    playClickSound();
                    setViewMode("sheet");
                    const el = document.getElementById("catalog-section");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="glass-control glass-btn-primary"
                  style={{ padding: "10px 18px", fontSize: "14px" }}
                >
                  <IconBook size={15} />
                  <span>Curriculum Sheet</span>
                </button>

                <Link
                  to="/showcase"
                  onClick={playClickSound}
                  className="glass-control"
                  style={{ padding: "10px 16px", fontSize: "14px", fontWeight: 600 }}
                >
                  <IconCube size={15} />
                  <span>3D Gallery</span>
                </Link>

                <Link
                  to="/scan"
                  onClick={playClickSound}
                  className="glass-control"
                  style={{ padding: "10px 16px", fontSize: "14px", fontWeight: 500 }}
                >
                  <IconCamera size={15} />
                  <span>Scan Diagram</span>
                </Link>
              </div>
            </div>

            {/* Right Column: Interactive Three.js Canvas */}
            <div style={{ height: "320px", minHeight: "260px", position: "relative" }}>
              <ThreeHeroCanvas />
            </div>
          </div>
        </section>

        {/* Topics Catalog Section */}
        <section id="catalog-section">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "var(--space-4)",
              marginBottom: "var(--space-4)",
            }}
          >
            <h2 style={{ fontSize: "22px", fontWeight: 700, color: "var(--text)" }}>
              Topics
            </h2>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-3)" }}>
              {/* Search Box */}
              <div
                style={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    left: "12px",
                    color: "var(--text-muted)",
                    display: "flex",
                    pointerEvents: "none",
                  }}
                >
                  <IconSearch size={14} />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search topics..."
                  aria-label="Search topics"
                  style={{
                    width: "240px",
                    padding: "8px 32px 8px 34px",
                    background: "var(--surface-1)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    color: "var(--text)",
                    fontSize: "13px",
                    fontFamily: "var(--font-ui)",
                    outline: "none",
                  }}
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    style={{
                      position: "absolute",
                      right: "8px",
                      background: "transparent",
                      border: "none",
                      color: "var(--text-muted)",
                      cursor: "pointer",
                      display: "flex",
                      padding: "2px",
                    }}
                  >
                    <IconX size={13} />
                  </button>
                )}
              </div>

              {/* View Mode Toggle (Grid vs. Sheet) */}
              <div
                style={{
                  display: "inline-flex",
                  padding: "3px",
                  borderRadius: "var(--radius)",
                  background: "var(--surface-1)",
                  border: "1px solid var(--border)",
                }}
              >
                <button
                  onClick={() => {
                    playClickSound();
                    setViewMode("grid");
                  }}
                  className="glass-control"
                  style={{
                    padding: "6px 12px",
                    fontSize: "12px",
                    fontWeight: viewMode === "grid" ? 600 : 500,
                    background: viewMode === "grid" ? "var(--accent-soft)" : "transparent",
                    color: viewMode === "grid" ? "var(--accent-hover)" : "var(--text-muted)",
                    border: "none",
                    borderRadius: "8px",
                  }}
                >
                  <IconLayers size={13} />
                  <span>Cards</span>
                </button>
                <button
                  onClick={() => {
                    playClickSound();
                    setViewMode("sheet");
                  }}
                  className="glass-control"
                  style={{
                    padding: "6px 12px",
                    fontSize: "12px",
                    fontWeight: viewMode === "sheet" ? 600 : 500,
                    background: viewMode === "sheet" ? "var(--accent-soft)" : "transparent",
                    color: viewMode === "sheet" ? "var(--accent-hover)" : "var(--text-muted)",
                    border: "none",
                    borderRadius: "8px",
                  }}
                >
                  <IconBook size={13} />
                  <span>Sheet</span>
                </button>
              </div>
            </div>
          </div>

          {/* Category Filter Chips */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "var(--space-2)",
              marginBottom: "var(--space-5)",
              paddingBottom: "var(--space-4)",
              borderBottom: "1px solid var(--border)",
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
            isEmpty={!loading && !error && filteredTopics.length === 0}
            emptyMessage={
              searchQuery
                ? `No topics matching "${searchQuery}". Try another keyword or clear the filter.`
                : "No topics in this category yet."
            }
            onRetry={() => loadTopics(selectedDiscipline)}
          >
            {viewMode === "grid" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
                  gridAutoRows: "1fr",
                  gap: "var(--space-4)",
                }}
              >
                {filteredTopics.map((t) => (
                  <SpecimenCard
                    key={t.id}
                    topic={t}
                    mastery={masteryMap[t.id]}
                  />
                ))}
              </div>
            ) : (
              <CurriculumSheet topics={filteredTopics} masteryMap={masteryMap} />
            )}
          </StateView>
        </section>
      </main>
    </div>
  );
}
