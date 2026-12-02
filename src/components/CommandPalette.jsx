import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { playClickSound } from "../shared/audio";

export default function CommandPalette({ isOpen, onClose, topics = [] }) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Static quick actions
  const defaultActions = [
    { id: "act-home", title: "Engineering Workbench (Home)", category: "Navigation", path: "/", icon: "📐" },
    { id: "act-sheet", title: "Core Engineering Curriculum Sheet", category: "Curriculum", path: "/#sheet", icon: "📑" },
    { id: "act-showcase", title: "Specimen 3D Turntable Showcase", category: "3D Gallery", path: "/showcase", icon: "💎" },
    { id: "act-scan", title: "Textbook Diagram Scanner (CV)", category: "Tools", path: "/scan", icon: "📷" },
    { id: "act-progress", title: "Loyalty Sparks & Engineering Ranks", category: "Account", path: "/progress", icon: "⚡" },
  ];

  // Map topics to searchable items
  const topicItems = topics.map((t) => ({
    id: `topic-${t.id}`,
    title: t.name,
    category: t.discipline,
    subtitle: `${t.partsCount || t.parts?.length || 0} Hotspots • ${t.triangleCount || "CAD"} triangles`,
    path: `/topics/${t.id}`,
    icon: "🔬",
  }));

  const allItems = [...defaultActions, ...topicItems];

  const filteredItems = allItems.filter((item) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.subtitle && item.subtitle.toLowerCase().includes(q))
    );
  }).slice(0, 10);

  const handleSelect = useCallback((item) => {
    playClickSound();
    onClose();
    navigate(item.path);
  }, [navigate, onClose]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isOpen) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          handleSelect(filteredItems[selectedIndex]);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, handleSelect, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(3, 7, 18, 0.75)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "12vh",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card"
        style={{
          width: "90%",
          maxWidth: "640px",
          background: "rgba(15, 23, 42, 0.94)",
          border: "1px solid rgba(56, 189, 248, 0.3)",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 30px rgba(56, 189, 248, 0.15)",
          borderRadius: "16px",
          overflow: "hidden",
        }}
      >
        {/* Search Input Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "16px 20px",
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <span style={{ fontSize: "18px", color: "var(--neon-blue)" }}>🔍</span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search 22 engineering specimens, hotspots, tools (or type jump)..."
            style={{
              flex: 1,
              background: "transparent",
              border: "none",
              outline: "none",
              color: "#F8FAFC",
              fontSize: "16px",
              fontFamily: "var(--font-ui)",
            }}
          />
          <span
            style={{
              fontSize: "11px",
              padding: "2px 6px",
              borderRadius: "4px",
              background: "rgba(255, 255, 255, 0.08)",
              color: "var(--paper-400)",
              fontFamily: "var(--font-mono)",
            }}
          >
            ESC to close
          </span>
        </div>

        {/* Results List */}
        <div style={{ maxHeight: "360px", overflowY: "auto", padding: "8px" }}>
          {filteredItems.length === 0 ? (
            <div style={{ padding: "32px 16px", textAlign: "center", color: "var(--paper-400)" }}>
              No engineering specimens or actions matching &ldquo;{query}&rdquo;
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    background: isSelected ? "rgba(56, 189, 248, 0.12)" : "transparent",
                    border: isSelected ? "1px solid rgba(56, 189, 248, 0.25)" : "1px solid transparent",
                    cursor: "pointer",
                    transition: "all 120ms ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span style={{ fontSize: "18px" }}>{item.icon}</span>
                    <div>
                      <div
                        style={{
                          fontSize: "14px",
                          fontWeight: 600,
                          color: isSelected ? "#38BDF8" : "#F8FAFC",
                        }}
                      >
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div style={{ fontSize: "12px", color: "var(--paper-400)", fontFamily: "var(--font-mono)" }}>
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: "11px",
                      padding: "3px 8px",
                      borderRadius: "999px",
                      background: "rgba(255, 255, 255, 0.06)",
                      color: "var(--paper-300)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {item.category}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div
          style={{
            padding: "10px 16px",
            background: "rgba(10, 15, 26, 0.8)",
            borderTop: "1px solid rgba(255, 255, 255, 0.06)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "12px",
            color: "var(--paper-400)",
            fontFamily: "var(--font-mono)",
          }}
        >
          <span>Navigate with &uarr; &darr;</span>
          <span>&crarr; to select</span>
        </div>
      </div>
    </div>
  );
}
