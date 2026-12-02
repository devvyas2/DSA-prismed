import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import AboutSheet from "./AboutSheet";
import CommandPalette from "../components/CommandPalette";
import { useLoyalty } from "./LoyaltyContext";
import { fetchTopics } from "../api/topics";
import { playClickSound } from "./audio";
import { IconInfo, IconSearch, IconVolumeOff, IconVolumeOn, IconZap } from "./Icons";

export default function HeaderBar({ backTo = null, backLabel = "Topics", title = null }) {
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [topics, setTopics] = useState([]);
  const location = useLocation();
  const { loyalty, soundOn, toggleSound } = useLoyalty();

  useEffect(() => {
    fetchTopics({ include_all: true })
      .then((data) => setTopics(data || []))
      .catch(() => {});
  }, []);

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

  const navLinkStyle = (isActive) => ({
    fontSize: "13px",
    fontWeight: isActive ? 600 : 500,
    color: isActive ? "var(--accent-hover)" : "var(--text-muted)",
    transition: "color var(--transition-fast)",
    whiteSpace: "nowrap",
  });

  return (
    <>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 100,
          padding: "12px var(--space-5)",
          background: "var(--surface-0)",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <div
          style={{
            maxWidth: "1400px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "var(--space-3)",
          }}
        >
          {/* Left: Brand or Back Button + Optional Title */}
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)", minWidth: 0 }}>
            {backTo ? (
              <Link
                to={backTo}
                onClick={playClickSound}
                className="glass-control"
                style={{
                  padding: "6px 12px",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "var(--text)",
                  whiteSpace: "nowrap",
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
                  flexShrink: 0,
                }}
              >
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "8px",
                    background: "var(--accent)",
                    color: "#090d14",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <IconZap size={16} />
                </div>
                <span
                  style={{
                    fontSize: "19px",
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: "var(--text)",
                  }}
                >
                  PrismEd
                </span>
              </Link>
            )}

            {title && (
              <h2
                style={{
                  fontSize: "16px",
                  fontWeight: 600,
                  color: "var(--text)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {title}
              </h2>
            )}
          </div>

          {/* Right: Top Navigation + XP Pill */}
          <nav
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "var(--space-4)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
              <Link to="/" onClick={playClickSound} style={navLinkStyle(location.pathname === "/" || location.pathname.startsWith("/topics"))}>
                Topics
              </Link>
              <Link to="/dsa" onClick={playClickSound} style={navLinkStyle(location.pathname.startsWith("/dsa"))}>
                DSA Lab
              </Link>
              <Link to="/scan" onClick={playClickSound} style={navLinkStyle(location.pathname.startsWith("/scan"))}>
                Scan
              </Link>
              <Link to="/progress" onClick={playClickSound} style={navLinkStyle(location.pathname.startsWith("/progress"))}>
                Progress
              </Link>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              {/* Command Palette Trigger */}
              <button
                onClick={() => {
                  playClickSound();
                  setIsCommandOpen(true);
                }}
                className="glass-control"
                style={{
                  padding: "6px 10px",
                  fontSize: "12px",
                  color: "var(--text-muted)",
                }}
                title="Search (Cmd+K)"
                aria-label="Open command search"
              >
                <IconSearch size={14} />
                <kbd
                  style={{
                    fontSize: "10px",
                    fontFamily: "var(--font-mono)",
                    background: "var(--surface-1)",
                    padding: "1px 5px",
                    borderRadius: "4px",
                    color: "var(--text-secondary)",
                  }}
                >
                  ⌘K
                </kbd>
              </button>

              {/* Single XP Progress Pill */}
              <Link
                to="/progress"
                onClick={playClickSound}
                className="badge-pill badge-spark"
                title={`${loyalty.sparks} XP • ${loyalty.streak}d streak • ${loyalty.tier?.title}`}
              >
                <IconZap size={13} />
                <span>{loyalty.sparks} XP</span>
              </Link>

              {/* Sound Toggle */}
              <button
                onClick={() => {
                  toggleSound();
                  playClickSound();
                }}
                className="glass-control"
                style={{
                  width: "30px",
                  height: "30px",
                  padding: 0,
                  color: "var(--text-muted)",
                }}
                title={soundOn ? "Mute audio" : "Enable audio"}
                aria-label="Toggle audio effects"
              >
                {soundOn ? <IconVolumeOn size={14} /> : <IconVolumeOff size={14} />}
              </button>

              {/* About Modal */}
              <button
                onClick={() => {
                  playClickSound();
                  setIsAboutOpen(true);
                }}
                className="glass-control"
                style={{
                  width: "30px",
                  height: "30px",
                  padding: 0,
                  color: "var(--text-muted)",
                }}
                title="About models & licenses"
                aria-label="About models and licenses"
              >
                <IconInfo size={14} />
              </button>
            </div>
          </nav>
        </div>
      </header>

      <AboutSheet isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
      <CommandPalette isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} topics={topics} />
    </>
  );
}
