import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { playClickSound } from "../shared/audio";
import { IconBook, IconCamera, IconCpu, IconCube, IconLayers, IconSearch, IconZap } from "../shared/Icons";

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

  const defaultActions = [
    { id: "act-home", title: "Topics Workbench (Home)", category: "Navigation", path: "/", Icon: IconLayers },
    { id: "act-dsa", title: "DSA Lab", category: "Curriculum", path: "/dsa", Icon: IconCpu },
    { id: "act-showcase", title: "3D Turntable Showcase", category: "3D Gallery", path: "/showcase", Icon: IconCube },
    { id: "act-scan", title: "Textbook Diagram Scanner", category: "Tools", path: "/scan", Icon: IconCamera },
    { id: "act-progress", title: "Progress & Ranks", category: "Account", path: "/progress", Icon: IconZap },
  ];

  // Map topics to searchable items
  const topicItems = topics.map((t) => ({
    id: `topic-${t.id}`,
    title: t.name,
    category: t.discipline,
    subtitle: `${t.partsCount || t.parts?.length || 0} hotspots`,
    path: `/topics/${t.id}`,
    Icon: IconBook,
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
          maxWidth: "600px",
          background: "var(--surface-1)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-md)",
          borderRadius: "var(--radius)",
          overflow: "hidden",
        }}
      >
        {/* Search Input Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "14px 18px",
            borderBottom: "1px solid var(--border)",
          }}
        >
          <span style={{ color: "var(--accent)", display: "flex" }}><IconSearch size={17} /></span>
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
              const ItemIcon = item.Icon || IconBook;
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
                    borderRadius: "var(--radius)",
                    background: isSelected ? "var(--accent-soft)" : "transparent",
                    border: isSelected ? "1px solid rgba(245, 158, 11, 0.28)" : "1px solid transparent",
                    cursor: "pointer",
                    transition: "all 120ms ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span style={{ color: isSelected ? "var(--accent)" : "var(--text-muted)", display: "flex" }}>
                      <ItemIcon size={16} />
                    </span>
                    <div>
                      <div
                        style={{
                          fontSize: "14px",
                          fontWeight: 600,
                          color: isSelected ? "var(--accent-hover)" : "var(--text)",
                        }}
                      >
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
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
