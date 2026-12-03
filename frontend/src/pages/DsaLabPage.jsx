import React, { useState } from "react";
import { Link } from "react-router-dom";
import HeaderBar from "../shared/HeaderBar";
import { playClickSound } from "../shared/audio";
import { IconBook, IconCpu, IconCube, IconSmartphone, IconTarget, IconZap } from "../shared/Icons";
import JoinClassModal from "../features/dsa/sync/JoinClassModal";
import { getClassCode, getClassName } from "../features/dsa/sync/syncEvents";

const DSA_MODULES = [
  {
    to: "/dsa/lab",
    title: "Step Player",
    description: "Step through algorithms line by line with live variables, call stack, and interactive 3D array and stack views.",
    tag: "3D Visualizer",
    color: "var(--accent)",
    Icon: IconCube,
  },
  {
    to: "/dsa/challenge",
    title: "Challenge Mode",
    description: "Solve DSA problems against test cases and use \"Where did I go wrong?\" to jump straight to the bug.",
    tag: "Practice",
    color: "var(--success)",
    Icon: IconTarget,
  },
  {
    to: "/dsa/run",
    title: "Python Tracer",
    description: "Run Python snippets directly in the browser with Pyodide and inspect the raw step-by-step execution trace.",
    tag: "Sandbox",
    color: "var(--accent-secondary)",
    Icon: IconZap,
  },
  {
    to: "/dsa/notes",
    title: "My Notes",
    description: "Review your saved study sheets with flow diagrams, dry-run tables, complexity charts, and quick revision bullets.",
    tag: "Notes Studio",
    color: "var(--accent)",
    Icon: IconBook,
  },
  {
    to: "/dsa/practice",
    title: "Practice Hub",
    description: "Master patterns with live Codeforces problems, curated LeetCode tracks, and your daily pick.",
    tag: "Codeforces + LC",
    color: "var(--success)",
    Icon: IconTarget,
  },
  {
    to: "/dsa/ar-test",
    title: "WebXR AR Test",
    description: "Verify real-scale surface placement and hit-test tracking on Android Chrome over HTTPS.",
    tag: "Mobile AR",
    color: "var(--text-secondary)",
    Icon: IconSmartphone,
  },
];

export default function DsaLabPage() {
  const [joinOpen, setJoinOpen] = useState(false);
  const [classInfo, setClassInfo] = useState(() => ({
    code: getClassCode(),
    name: getClassName(),
  }));

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar />

      <main
        className="page-enter"
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "var(--space-6) var(--space-5)",
          width: "100%",
          flex: 1,
        }}
      >
        {/* Hub Header */}
        <section style={{ marginBottom: "var(--space-6)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBottom: "var(--space-2)" }}>
            <span style={{ color: "var(--accent)", display: "flex" }}>
              <IconCpu size={18} />
            </span>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 600,
                color: "var(--accent-hover)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              DSA Lab
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-end",
              justifyContent: "space-between",
              gap: "var(--space-4)",
            }}
          >
            <div>
              <h1 style={{ fontSize: "clamp(24px, 3vw, 32px)", fontWeight: 700, color: "var(--text)", marginBottom: "var(--space-2)" }}>
                Interactive Algorithm Workbench
              </h1>
              <p style={{ fontSize: "15px", color: "var(--text-muted)", maxWidth: "600px", margin: 0 }}>
                Trace Python execution in real time, debug failing test cases, and inspect arrays and call stacks in 3D.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
              <button
                type="button"
                className={classInfo.code ? "btn btn-secondary" : "btn btn-primary"}
                onClick={() => {
                  playClickSound();
                  setJoinOpen(true);
                }}
                style={{ fontSize: "13px" }}
              >
                {classInfo.code ? `Class: ${classInfo.name || classInfo.code}` : "Join a class"}
              </button>
              <Link
                to="/dsa/teacher"
                onClick={playClickSound}
                className="btn btn-secondary"
                style={{ fontSize: "13px", textDecoration: "none" }}
              >
                Teacher View
              </Link>
            </div>
          </div>
        </section>

        <JoinClassModal
          isOpen={joinOpen}
          onClose={() => setJoinOpen(false)}
          onClassChange={setClassInfo}
        />

        {/* Clean Card Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
            gridAutoRows: "1fr",
            gap: "var(--space-4)",
          }}
        >
          {DSA_MODULES.map((item) => {
            const CardIcon = item.Icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={playClickSound}
                style={{
                  display: "block",
                  textDecoration: "none",
                  color: "inherit",
                  height: "100%",
                }}
              >
                <div
                  className="glass-card"
                  style={{
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    padding: "var(--space-5)",
                    gap: "var(--space-4)",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "var(--space-3)",
                      }}
                    >
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "var(--radius)",
                          background: "var(--surface-2)",
                          border: "1px solid var(--border)",
                          color: item.color,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <CardIcon size={18} />
                      </div>
                    </div>

                    <h2 style={{ fontSize: "18px", fontWeight: 700, color: "var(--text)", marginBottom: "var(--space-2)" }}>
                      {item.title}
                    </h2>

                    <p
                      style={{
                        fontSize: "14px",
                        color: "var(--text-muted)",
                        lineHeight: 1.5,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        margin: 0,
                      }}
                    >
                      {item.description}
                    </p>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--space-2)",
                      paddingTop: "var(--space-3)",
                      borderTop: "1px solid var(--border)",
                    }}
                  >
                    <span
                      style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "50%",
                        backgroundColor: item.color,
                        flexShrink: 0,
                      }}
                    />
                    <span style={{ fontSize: "12px", fontWeight: 500, color: "var(--text-secondary)" }}>
                      {item.tag}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
