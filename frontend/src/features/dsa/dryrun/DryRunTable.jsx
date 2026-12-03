import React, { useMemo, useState } from "react";
import { buildDryRunTable, MAX_DRYRUN_ROWS } from "./buildDryRunTable";

function toMarkdown(table, sampleName) {
  const headers = [
    table.effectiveMode === "line" ? "Line" : table.effectiveMode === "call" ? "Call" : "Iter",
    ...(table.effectiveMode === "line" ? ["Code"] : []),
    ...table.columns,
    ...(table.effectiveMode !== "line" ? ["Return"] : []),
  ];
  const sep = headers.map(() => "---");
  const lines = [
    `### Dry-Run Table: ${sampleName}`,
    `| ${headers.join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
  ];

  for (const r of table.rows) {
    const cells = [
      r.label,
      ...(table.effectiveMode === "line" ? [r.source.replace(/\|/g, "\\|")] : []),
      ...table.columns.map((c) => r.values[c] ?? "-"),
      ...(table.effectiveMode !== "line" ? [r.ret ?? "-"] : []),
    ];
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return lines.join("\n");
}

function toCsv(table) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const headers = [
    table.effectiveMode === "line" ? "Line" : table.effectiveMode === "call" ? "Call" : "Iter",
    ...(table.effectiveMode === "line" ? ["Code"] : []),
    ...table.columns,
    ...(table.effectiveMode !== "line" ? ["Return"] : []),
  ];
  const rows = [headers.map(esc).join(",")];
  for (const r of table.rows) {
    const cells = [
      r.label,
      ...(table.effectiveMode === "line" ? [r.source] : []),
      ...table.columns.map((c) => r.values[c] ?? "-"),
      ...(table.effectiveMode !== "line" ? [r.ret ?? "-"] : []),
    ];
    rows.push(cells.map(esc).join(","));
  }
  return rows.join("\n");
}

export default function DryRunTable({
  steps = [],
  sourceCode = "",
  sampleName = "Algorithm",
  currentIndex = 0,
  onSeek = () => {},
}) {
  const [mode, setMode] = useState("auto");
  const [copied, setCopied] = useState(false);

  const table = useMemo(
    () => buildDryRunTable(steps, sourceCode, { mode }),
    [steps, sourceCode, mode]
  );

  // Highlight the row matching currentIndex (or the most recent row <= currentIndex)
  const activeRowId = useMemo(() => {
    if (table.rows.length === 0) return null;
    const exact = table.rows.find((r) => r.stepIndex === currentIndex);
    if (exact) return exact.id;
    let latest = null;
    for (const r of table.rows) {
      if (r.stepIndex <= currentIndex) latest = r;
    }
    return latest?.id || null;
  }, [table.rows, currentIndex]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(toMarkdown(table, sampleName));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCsv = () => {
    const csv = toCsv(table);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dry-run-${sampleName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const showReturnCol = table.effectiveMode !== "line";
  const showSourceCol = table.effectiveMode === "line";

  return (
    <div className="dry-run-print-area" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      {/* Print-only Header & Source Code */}
      <div className="dry-run-print-only">
        <h2 style={{ fontSize: "18px", margin: "0 0 8px 0" }}>Dry-Run Table — {sampleName}</h2>
        <pre
          style={{
            margin: 0,
            padding: "8px",
            border: "1px solid #cbd5e1",
            borderRadius: "6px",
            fontSize: "11px",
            fontFamily: "monospace",
            whiteSpace: "pre-wrap",
          }}
        >
          {sourceCode}
        </pre>
      </div>

      {/* Mode Switch + Export Actions */}
      <div
        className="dry-run-no-print"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "var(--space-2)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            padding: "2px",
            borderRadius: "var(--radius)",
            background: "var(--surface-0)",
            border: "1px solid var(--border)",
          }}
        >
          {[
            { id: "iteration", label: "Iterations" },
            { id: "call", label: "Calls" },
            { id: "line", label: "Every line" },
          ].map((m) => {
            const active = table.effectiveMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className="glass-control"
                style={{
                  padding: "4px 10px",
                  fontSize: "11px",
                  fontWeight: active ? 600 : 500,
                  background: active ? "var(--accent-soft)" : "transparent",
                  color: active ? "var(--accent-hover)" : "var(--text-muted)",
                  border: "none",
                  borderRadius: "8px",
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-1)" }}>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="glass-control"
            style={{ padding: "4px 8px", fontSize: "11px", color: "var(--text-secondary)" }}
          >
            {copied ? "Copied!" : "Copy MD"}
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="glass-control"
            style={{ padding: "4px 8px", fontSize: "11px", color: "var(--text-secondary)" }}
          >
            CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="glass-control"
            style={{ padding: "4px 8px", fontSize: "11px", color: "var(--text-secondary)" }}
          >
            Print / PDF
          </button>
        </div>
      </div>

      {/* Scrollable Table with Sticky Header & Sticky First Column */}
      {table.rows.length === 0 ? (
        <p style={{ fontSize: "13px", color: "var(--text-muted)", margin: 0 }}>
          No rows for this mode. Try switching to Calls or Every line.
        </p>
      ) : (
        <div
          style={{
            maxHeight: "340px",
            overflow: "auto",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--surface-0)",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
            }}
          >
            <thead>
              <tr
                style={{
                  position: "sticky",
                  top: 0,
                  zIndex: 3,
                  background: "var(--surface-2)",
                  borderBottom: "1px solid var(--border)",
                }}
              >
                <th
                  style={{
                    position: "sticky",
                    left: 0,
                    zIndex: 4,
                    background: "var(--surface-2)",
                    padding: "7px 10px",
                    textAlign: "left",
                    color: "var(--text-muted)",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    borderRight: "1px solid var(--border)",
                  }}
                >
                  {table.effectiveMode === "line" ? "Line" : table.effectiveMode === "call" ? "Call" : "Iter"}
                </th>
                {showSourceCol && (
                  <th style={{ padding: "7px 10px", textAlign: "left", color: "var(--text-muted)", fontWeight: 600, whiteSpace: "nowrap" }}>
                    Code
                  </th>
                )}
                {table.columns.map((col) => (
                  <th
                    key={col}
                    style={{
                      padding: "7px 10px",
                      textAlign: "left",
                      color: "var(--text-secondary)",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {col}
                  </th>
                ))}
                {showReturnCol && (
                  <th style={{ padding: "7px 10px", textAlign: "left", color: "var(--accent-secondary)", fontWeight: 600, whiteSpace: "nowrap" }}>
                    Return
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r) => {
                const isActive = r.id === activeRowId;
                const rowBg = isActive ? "var(--surface-2)" : "var(--surface-0)";

                return (
                  <tr
                    key={r.id}
                    onClick={() => onSeek(r.stepIndex)}
                    style={{
                      background: rowBg,
                      borderBottom: "1px solid var(--border)",
                      cursor: "pointer",
                    }}
                  >
                    <td
                      style={{
                        position: "sticky",
                        left: 0,
                        zIndex: 2,
                        background: rowBg,
                        padding: "6px 10px",
                        color: isActive ? "var(--accent-hover)" : "var(--text-muted)",
                        fontWeight: isActive ? 700 : 500,
                        whiteSpace: "nowrap",
                        borderRight: "1px solid var(--border)",
                      }}
                    >
                      {r.label}
                    </td>

                    {showSourceCol && (
                      <td style={{ padding: "6px 10px", color: "var(--text-muted)", whiteSpace: "nowrap", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {r.source}
                      </td>
                    )}

                    {table.columns.map((col) => {
                      const changed = r.changed?.has(col);
                      return (
                        <td
                          key={col}
                          style={{
                            padding: "6px 10px",
                            whiteSpace: "nowrap",
                            background: changed ? "var(--accent-soft)" : "transparent",
                            color: changed ? "var(--accent-hover)" : "var(--text)",
                            fontWeight: changed ? 600 : 400,
                          }}
                        >
                          {r.values[col] ?? "-"}
                        </td>
                      );
                    })}

                    {showReturnCol && (
                      <td style={{ padding: "6px 10px", color: r.isEnd || (r.ret && r.ret !== "-") ? "#34d399" : "var(--text-muted)", fontWeight: r.isEnd ? 700 : 400, whiteSpace: "nowrap" }}>
                        {r.ret ?? "-"}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {table.truncated && (
        <div className="dry-run-no-print" style={{ fontSize: "11px", color: "var(--accent-hover)" }}>
          Showing first {MAX_DRYRUN_ROWS} rows
        </div>
      )}
    </div>
  );
}
