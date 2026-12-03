import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import MermaidDiagram from "./MermaidDiagram";
import { getNote } from "./notesStore";

function buildDryRunMarkdown(dryRun) {
  if (!dryRun || !dryRun.rows || dryRun.rows.length === 0) return "_No dry-run rows._";
  const showRet = dryRun.effectiveMode !== "line";
  const headers = [
    dryRun.effectiveMode === "line" ? "Line" : dryRun.effectiveMode === "call" ? "Call" : "Iter",
    ...dryRun.columns,
    ...(showRet ? ["Return"] : []),
  ];
  const sep = headers.map(() => "---");
  const lines = [`| ${headers.join(" | ")} |`, `| ${sep.join(" | ")} |`];
  for (const r of dryRun.rows) {
    const cells = [
      r.label,
      ...dryRun.columns.map((c) => r.values?.[c] ?? "-"),
      ...(showRet ? [r.ret ?? "-"] : []),
    ];
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return lines.join("\n");
}

function buildFullMarkdown(note) {
  const parts = [
    `# ${note.title}`,
    `**Pattern:** ${note.pattern}`,
    "",
    note.intuition,
    "",
    "## Problem & Your Code",
    note.statement ? `${note.statement}\n` : "",
    "```python",
    note.code.trimEnd(),
    "```",
    "",
    "## How It Ran",
    "```mermaid",
    note.flowMermaid,
    "```",
    "",
    "## Dry-Run Table",
    buildDryRunMarkdown(note.dryRun),
    "",
  ];

  if (note.complexityFit) {
    parts.push(
      "## Complexity",
      `Behaves like **${note.complexityFit.label}** (${note.complexityFit.formulaText}).`,
      ""
    );
  }

  parts.push(
    "## Edge Cases",
    ...(note.edgeCases || []).map((e) => `- ${e}`),
    "",
    "## Common Mistakes",
    ...(note.commonMistakes || []).map((m) => `- ${m}`),
    "",
    "## Your Journey",
    `- Attempts recorded: ${note.journey?.attempts || 0}`,
    `- Hints used: ${note.journey?.hintsUsed || 0}`,
    ...(note.journey?.errors?.length ? note.journey.errors.map((e) => `- Error hit: ${e}`) : ["- No errors recorded."]),
    "",
    "## Quick Revision",
    ...(note.revision || []).map((r) => `- ${r}`),
    ""
  );

  return parts.join("\n");
}

function MiniComplexitySvg({ points }) {
  if (!points || points.length === 0) return null;
  const W = 440;
  const H = 170;
  const PAD = 36;
  const maxN = Math.max(...points.map((p) => p.n), 1);
  const maxS = Math.max(...points.map((p) => p.steps), 1);
  const mx = (n) => PAD + (n / maxN) * (W - PAD * 2);
  const my = (s) => H - PAD - (s / maxS) * (H - PAD * 1.5);
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"} ${mx(p.n).toFixed(1)} ${my(p.steps).toFixed(1)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: "460px", height: "auto", display: "block" }}>
      <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#64748b" strokeWidth="1" />
      <line x1={PAD} y1={14} x2={PAD} y2={H - PAD} stroke="#64748b" strokeWidth="1" />
      <path d={d} fill="none" stroke="#f59e0b" strokeWidth="2.5" />
      {points.map((p) => (
        <circle key={p.n} cx={mx(p.n)} cy={my(p.steps)} r={4} fill="#f59e0b" />
      ))}
    </svg>
  );
}

export default function NotesDetailPage() {
  const { id } = useParams();
  const note = useMemo(() => getNote(id), [id]);
  const [copied, setCopied] = useState(false);

  if (!note) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <HeaderBar backTo="/dsa/notes" backLabel="My Notes" title="Note Not Found" />
        <main style={{ maxWidth: "800px", margin: "48px auto", padding: "0 20px", textAlign: "center" }}>
          <p style={{ color: "var(--text-muted)" }}>This study note was not found.</p>
          <Link to="/dsa/notes" style={{ color: "var(--accent)" }}>Back to My Notes</Link>
        </main>
      </div>
    );
  }

  const handleCopyMd = async () => {
    try {
      await navigator.clipboard.writeText(buildFullMarkdown(note));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadMd = () => {
    const blob = new Blob([buildFullMarkdown(note)], { type: "text/markdown;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${note.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showRet = note.dryRun?.effectiveMode !== "line";

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <HeaderBar backTo="/dsa/notes" backLabel="My Notes" title={note.title} />

      <main
        className="page-enter notes-print-area"
        style={{
          maxWidth: "960px",
          margin: "0 auto",
          padding: "var(--space-5)",
          width: "100%",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-4)",
        }}
      >
        {/* Export Bar */}
        <div className="dry-run-no-print" style={{ display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: "var(--space-2)" }}>
          <button type="button" onClick={handleCopyMd} className="glass-control" style={{ padding: "6px 12px", fontSize: "12px" }}>
            {copied ? "Copied Markdown!" : "Copy Markdown"}
          </button>
          <button type="button" onClick={handleDownloadMd} className="glass-control" style={{ padding: "6px 12px", fontSize: "12px" }}>
            Download .md
          </button>
          <button type="button" onClick={() => window.print()} className="glass-control glass-btn-primary" style={{ padding: "6px 14px", fontSize: "12px" }}>
            Print / Save as PDF
          </button>
        </div>

        {/* 1. Title + pattern + intuition */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
            <span className="badge-pill badge-spark" style={{ fontSize: "11px" }}>{note.pattern}</span>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: "11px", color: "var(--text-muted)" }}>
              source: {note.source}
            </span>
          </div>
          <h1 style={{ fontSize: "26px", margin: "0 0 8px 0" }}>{note.title}</h1>
          <p style={{ fontSize: "15px", color: "var(--text-secondary)", margin: 0 }}>{note.intuition}</p>
        </GlassPanel>

        {/* 2. Problem and your code */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <h2 style={{ fontSize: "17px", margin: 0 }}>Problem &amp; Your Code</h2>
          {note.statement && <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0 }}>{note.statement}</p>}
          <pre
            style={{
              margin: 0,
              padding: "var(--space-3)",
              background: "var(--surface-0)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
              lineHeight: 1.55,
              overflowX: "auto",
            }}
          >
            {note.code}
          </pre>
        </GlassPanel>

        {/* 3. How it ran (lazy-loaded Mermaid) */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <h2 style={{ fontSize: "17px", margin: 0 }}>How It Ran</h2>
          <MermaidDiagram chart={note.flowMermaid} />
        </GlassPanel>

        {/* 4. Dry-run table */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <h2 style={{ fontSize: "17px", margin: 0 }}>Dry-Run Table</h2>
          {note.dryRun?.rows?.length > 0 ? (
            <div style={{ overflowX: "auto", border: "1px solid var(--border)", borderRadius: "var(--radius)" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "var(--font-mono)", fontSize: "12px" }}>
                <thead>
                  <tr style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
                    <th style={{ padding: "7px 10px", textAlign: "left" }}>
                      {note.dryRun.effectiveMode === "line" ? "Line" : note.dryRun.effectiveMode === "call" ? "Call" : "Iter"}
                    </th>
                    {note.dryRun.columns.map((c) => (
                      <th key={c} style={{ padding: "7px 10px", textAlign: "left" }}>{c}</th>
                    ))}
                    {showRet && <th style={{ padding: "7px 10px", textAlign: "left" }}>Return</th>}
                  </tr>
                </thead>
                <tbody>
                  {note.dryRun.rows.map((r, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "6px 10px" }}>{r.label}</td>
                      {note.dryRun.columns.map((c) => (
                        <td key={c} style={{ padding: "6px 10px" }}>{r.values?.[c] ?? "-"}</td>
                      ))}
                      {showRet && <td style={{ padding: "6px 10px" }}>{r.ret ?? "-"}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>No dry-run rows recorded.</p>
          )}
        </GlassPanel>

        {/* 5. Complexity (if measured) */}
        {note.complexityFit && (
          <GlassPanel className="notes-section" style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <h2 style={{ fontSize: "17px", margin: 0 }}>Complexity</h2>
            <p style={{ fontSize: "14px", margin: 0 }}>
              Behaves like <strong style={{ fontFamily: "var(--font-mono)", color: "var(--accent-hover)" }}>{note.complexityFit.label}</strong>{" "}
              ({note.complexityFit.formulaText}, {note.complexityFit.confidence} confidence).
            </p>
            <MiniComplexitySvg points={note.complexityPoints} />
          </GlassPanel>
        )}

        {/* 6. Edge cases */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)" }}>
          <h2 style={{ fontSize: "17px", margin: "0 0 10px 0" }}>Edge Cases</h2>
          <ul style={{ paddingLeft: "20px", margin: 0, display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", color: "var(--text-secondary)" }}>
            {(note.edgeCases || []).map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </GlassPanel>

        {/* 7. Common mistakes */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)" }}>
          <h2 style={{ fontSize: "17px", margin: "0 0 10px 0" }}>Common Mistakes</h2>
          <ul style={{ paddingLeft: "20px", margin: 0, display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", color: "var(--text-secondary)" }}>
            {(note.commonMistakes || []).map((m, i) => <li key={i}>{m}</li>)}
          </ul>
        </GlassPanel>

        {/* 8. Your journey */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)" }}>
          <h2 style={{ fontSize: "17px", margin: "0 0 10px 0" }}>Your Journey</h2>
          <ul style={{ paddingLeft: "20px", margin: 0, display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", color: "var(--text-secondary)" }}>
            {note.testSummary && <li>Tests passed: {note.testSummary.passed} / {note.testSummary.total}</li>}
            <li>Challenge attempts recorded: {note.journey?.attempts || 0}</li>
            <li>Hints used: {note.journey?.hintsUsed || 0}</li>
            {note.journey?.errors?.length > 0 ? (
              note.journey.errors.map((err, i) => <li key={i}>Error hit: {err}</li>)
            ) : (
              <li>Clean run — no errors recorded.</li>
            )}
          </ul>
        </GlassPanel>

        {/* 9. Quick revision (5 bullets) */}
        <GlassPanel className="notes-section" style={{ padding: "var(--space-5)", borderLeft: "3px solid var(--accent)" }}>
          <h2 style={{ fontSize: "17px", margin: "0 0 10px 0" }}>Quick Revision</h2>
          <ul style={{ paddingLeft: "20px", margin: 0, display: "flex", flexDirection: "column", gap: "6px", fontSize: "14px", color: "var(--text)" }}>
            {(note.revision || []).map((r, i) => <li key={i}>{r}</li>)}
          </ul>
          <div style={{ marginTop: "var(--space-4)", paddingTop: "var(--space-3)", borderTop: "1px solid var(--border)" }}>
            <Link to="/dsa/practice" className="btn btn-primary" style={{ textDecoration: "none", fontSize: "13px" }}>
              Practice this pattern →
            </Link>
          </div>
        </GlassPanel>
      </main>
    </div>
  );
}
