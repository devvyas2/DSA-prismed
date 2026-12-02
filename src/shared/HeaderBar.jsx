import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import AboutSheet from "./AboutSheet";
import CommandPalette from "../components/CommandPalette";
import { useLoyalty } from "./LoyaltyContext";
import { fetchTopics } from "../api/topics";
import { playClickSound } from "./audio";

export default function HeaderBar({ backTo = null, backLabel = "Back to bench", title = null, catalogNumber = null }) {
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [topics, setTopics] = useState([]);
  const location = useLocation();
  const { loyalty, soundOn, toggleSound } = useLoyalty();

  // Load topics for Command Palette search
  useEffect(() => {
    fetchTopics({ include_all: true })
      .then((data) => setTopics(data || []))
      .catch(() => {});
  }, []);

  // Global Cmd+K / Ctrl+K listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header
        className="glass-surface"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 100,
          borderRadius: 0,
          borderLeft: "none",
          borderRight: "none",
          borderTop: "none",
          padding: "12px 24px",
          background: "rgba(9, 13, 20, 0.85)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <div
          style={{
            maxWidth: "1400px",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          {/* Left: Brand or Back Button */}
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            {backTo ? (
              <Link
                to={backTo}
                onClick={playClickSound}
                className="glass-control"
                style={{
                  padding: "6px 14px",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#F8FAFC",
                }}
              >
                ← {backLabel}
              </Link>
            ) : (
              <Link
                to="/"
                onClick={playClickSound}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <div
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "8px",
                    background: "linear-gradient(135deg, #06B6D4, #3B82F6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 0 16px rgba(6, 182, 212, 0.4)",
                  }}
                >
                  <span style={{ fontSize: "16px" }}>⚡</span>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px" }}>
                  <span
                    style={{
                      fontFamily: "var(--font-display)",
                      fontSize: "22px",
                      fontWeight: 800,
                      letterSpacing: "-0.5px",
                      background: "linear-gradient(135deg, #FFFFFF 40%, #94A3B8 100%)",
                      WebkitBackgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    PrismEd
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 700,
                      color: "#38BDF8",
                      fontFamily: "var(--font-mono)",
                      letterSpacing: "0.5px",
                    }}
                  >
                    v3.0
                  </span>
                </div>
              </Link>
            )}

            {title && (
              <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                {catalogNumber && (
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: "12px",
                      color: "var(--neon-blue)",
                      background: "rgba(56, 189, 248, 0.1)",
                      padding: "2px 6px",
                      borderRadius: "4px",
                    }}
                  >
                    {catalogNumber}
                  </span>
                )}
                <h2 style={{ fontSize: "17px", fontWeight: 700, color: "var(--paper-100)" }}>{title}</h2>
              </div>
            )}
          </div>

          {/* Center / Right: Navigation & Actions */}
          <nav style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            {/* Quick Navigation Links */}
            <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
              <Link
                to="/"
                onClick={playClickSound}
                style={{
                  fontSize: "13px",
                  fontWeight: location.pathname === "/" ? 700 : 500,
                  color: location.pathname === "/" ? "#38BDF8" : "var(--paper-400)",
                  transition: "color 150ms ease",
                }}
              >
                Bench
              </Link>

              <Link
                to="/showcase"
                onClick={playClickSound}
                style={{
                  fontSize: "13px",
                  fontWeight: location.pathname.startsWith("/showcase") ? 700 : 500,
                  color: location.pathname.startsWith("/showcase") ? "#38BDF8" : "var(--paper-400)",
                  transition: "color 150ms ease",
                }}
              >
                3D Gallery
              </Link>

              <Link
                to="/scan"
                onClick={playClickSound}
                style={{
                  fontSize: "13px",
                  fontWeight: location.pathname.startsWith("/scan") ? 700 : 500,
                  color: location.pathname.startsWith("/scan") ? "#10B981" : "var(--paper-400)",
                  transition: "color 150ms ease",
                }}
              >
                CV Scanner
              </Link>

              <Link
                to="/progress"
                onClick={playClickSound}
                style={{
                  fontSize: "13px",
                  fontWeight: location.pathname.startsWith("/progress") ? 700 : 500,
                  color: location.pathname.startsWith("/progress") ? "#F59E0B" : "var(--paper-400)",
                  transition: "color 150ms ease",
                }}
              >
                Progress
              </Link>
            </div>

            {/* Command Palette Trigger */}
            <button
              onClick={() => {
                playClickSound();
                setIsCommandOpen(true);
              }}
              className="glass-control"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "6px 12px",
                fontSize: "12px",
                color: "var(--paper-400)",
                borderRadius: "8px",
              }}
              title="Search specimens & tools (Cmd+K)"
            >
              <span>🔍 Search</span>
              <kbd
                style={{
                  fontSize: "10px",
                  fontFamily: "var(--font-mono)",
                  background: "rgba(255, 255, 255, 0.08)",
                  padding: "1px 5px",
                  borderRadius: "4px",
                  color: "var(--paper-300)",
                }}
              >
                ⌘K
              </kbd>
            </button>

            {/* Streak & Loyalty Sparks Badges */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <div
                className="badge-pill badge-streak"
                title={`${loyalty.streak} day learning streak!`}
              >
                <span className="flame-anim">🔥</span>
                <span>{loyalty.streak}d</span>
              </div>

              <Link
                to="/progress"
                onClick={playClickSound}
                className="badge-pill badge-spark"
                title={`${loyalty.sparks} Engineering Sparks • Rank: ${loyalty.tier?.title}`}
              >
                <span>⚡</span>
                <span>{loyalty.sparks}</span>
                <span style={{ opacity: 0.75, fontSize: "11px" }}>{loyalty.tier?.badge}</span>
              </Link>
            </div>

            {/* Sound FX Toggle */}
            <button
              onClick={() => {
                toggleSound();
                playClickSound();
              }}
              className="glass-control"
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                fontSize: "13px",
                padding: 0,
              }}
              title={soundOn ? "Mute interactive audio" : "Enable interactive audio"}
              aria-label="Toggle audio effects"
            >
              {soundOn ? "🔊" : "🔇"}
            </button>

            {/* About Modal */}
            <button
              onClick={() => {
                playClickSound();
                setIsAboutOpen(true);
              }}
              className="glass-control"
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                fontSize: "13px",
                padding: 0,
                color: "var(--paper-300)",
              }}
              title="About specimens, licenses & architecture"
              aria-label="About specimens, licenses and architecture"
            >
              ℹ
            </button>
          </nav>
        </div>
      </header>

      <AboutSheet isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
      <CommandPalette isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} topics={topics} />
    </>
  );
}
