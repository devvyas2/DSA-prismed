import React from "react";
import { Link } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import GlassPanel from "../shared/GlassPanel";
import { IconCpu, IconLayers } from "../shared/Icons";

export default function DsaLabPage() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar />

      <main
        className="page-enter"
        style={{
          maxWidth: "960px",
          margin: "0 auto",
          padding: "var(--space-7) var(--space-5)",
          width: "100%",
          flex: 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <GlassPanel
          style={{
            width: "100%",
            maxWidth: "540px",
            padding: "var(--space-6)",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "var(--space-4)",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "var(--radius)",
              background: "var(--accent-soft)",
              border: "1px solid rgba(245, 158, 11, 0.3)",
              color: "var(--accent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconCpu size={22} />
          </div>

          <h1 style={{ fontSize: "24px", fontWeight: 700, color: "var(--text)", margin: 0 }}>
            DSA Lab is coming together
          </h1>

          <p style={{ fontSize: "15px", color: "var(--text-muted)", margin: 0, maxWidth: "420px" }}>
            Interactive algorithm visualizers and step-by-step data structure sandboxes will live here soon. Meanwhile, you can explore the 3D DSA assemblies in Topics.
          </p>

          <Link
            to="/"
            className="glass-control glass-btn-primary"
            style={{ padding: "10px 18px", fontSize: "14px", marginTop: "var(--space-2)" }}
          >
            <IconLayers size={15} />
            <span>Browse Topics</span>
          </Link>
        </GlassPanel>
      </main>
    </div>
  );
}
