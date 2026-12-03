import React, { useState } from "react";
import { Link } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import { IconBook, IconX } from "../../../shared/Icons";
import { deleteNote, listNotes } from "./notesStore";

export default function NotesListPage() {
  const [notes, setNotes] = useState(() => listNotes());

  const handleDelete = (id) => {
    deleteNote(id);
    setNotes(listNotes());
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/dsa" backLabel="DSA Lab" title="My Notes" />

      <main
        className="page-enter"
        style={{
          maxWidth: "1000px",
          margin: "0 auto",
          padding: "var(--space-5)",
          width: "100%",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        {notes.length === 0 ? (
          <GlassPanel style={{ padding: "var(--space-6)", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-3)" }}>
            <IconBook size={24} style={{ color: "var(--accent)" }} />
            <h2 style={{ fontSize: "18px", margin: 0 }}>No study notes yet</h2>
            <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0, maxWidth: "420px" }}>
              Run any algorithm in the Step Player or pass a Challenge, then click &ldquo;Make notes&rdquo; to save a printable study sheet.
            </p>
            <div style={{ display: "flex", gap: "var(--space-3)", marginTop: "var(--space-2)" }}>
              <Link to="/dsa/lab" className="glass-control glass-btn-primary" style={{ padding: "8px 16px", fontSize: "13px" }}>
                Open Step Player
              </Link>
              <Link to="/dsa/challenge" className="glass-control" style={{ padding: "8px 16px", fontSize: "13px" }}>
                Open Challenge Mode
              </Link>
            </div>
          </GlassPanel>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "var(--space-4)" }}>
            {notes.map((n) => (
              <GlassPanel key={n.id} className="glass-card" style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "var(--space-3)" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", marginBottom: "6px" }}>
                    <Link to={`/dsa/notes/${n.id}`} style={{ fontSize: "16px", fontWeight: 700, color: "var(--text)" }}>
                      {n.title}
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      className="glass-control"
                      style={{ padding: "4px", width: "26px", height: "26px", color: "var(--text-muted)" }}
                      aria-label={`Delete ${n.title}`}
                    >
                      <IconX size={13} />
                    </button>
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--accent-hover)", marginBottom: "6px" }}>
                    {n.pattern}
                  </div>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {n.intuition}
                  </p>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "var(--space-2)", borderTop: "1px solid var(--border)", fontSize: "11px", color: "var(--text-muted)" }}>
                  <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                  <Link to={`/dsa/notes/${n.id}`} style={{ color: "var(--accent)", fontWeight: 600 }}>
                    Open note →
                  </Link>
                </div>
              </GlassPanel>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
