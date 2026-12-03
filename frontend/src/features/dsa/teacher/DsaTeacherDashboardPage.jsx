import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import apiClient from "../../../api/client";
import problems from "../challenge/problems.json";
import { IconLayers, IconRotate } from "../../../shared/Icons";

const PROBLEM_TITLE_MAP = new Map(
    (Array.isArray(problems) ? problems : []).map((p) => [p.id, p.title || p.id])
);

function formatPct(pct) {
    if (typeof pct !== "number" || Number.isNaN(pct)) return "—";
    return `${Math.round(pct)}%`;
}

function formatRelativeTime(iso) {
    if (!iso) return "No activity yet";
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return iso;
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return new Date(ts).toLocaleDateString();
}

function SvgBar({ percent, color, width = 96, height = 10, label }) {
    const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
    const fillWidth = Math.round((clamped / 100) * width);
    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={label || `${Math.round(clamped)}%`}
            style={{ display: "block", overflow: "visible" }}
        >
            <rect
                x="0"
                y="0"
                width={width}
                height={height}
                rx={height / 2}
                fill="rgba(148, 163, 184, 0.18)"
            />
            {fillWidth > 0 ? (
                <rect
                    x="0"
                    y="0"
                    width={fillWidth}
                    height={height}
                    rx={height / 2}
                    fill={color}
                />
            ) : null}
        </svg>
    );
}

function buildInsights(data) {
    if (!data) return [];
    const insights = [];
    const perProblem = Array.isArray(data.perProblem) ? data.perProblem : [];

    if (perProblem.length > 0) {
        const sortedByPass = [...perProblem]
            .filter((p) => p.attempts > 0)
            .sort((a, b) => a.passRate - b.passRate);
        if (sortedByPass.length > 0) {
            const hardest = sortedByPass[0];
            const title = PROBLEM_TITLE_MAP.get(hardest.problemId) || hardest.problemId;
            insights.push(
                `${title} has the lowest pass rate (${formatPct(hardest.passRate)} across ${hardest.attempts} attempts).`
            );
        }

        const errorCounts = new Map();
        const lineCounts = new Map();
        for (const p of perProblem) {
            for (const err of p.topErrors || []) {
                errorCounts.set(err.errorType, (errorCounts.get(err.errorType) || 0) + err.count);
            }
            for (const ln of p.topLines || []) {
                const key = `${p.problemId}|L${ln.line}|${ln.lineText || ""}`;
                lineCounts.set(key, (lineCounts.get(key) || 0) + ln.count);
            }
        }
        const topErr = [...errorCounts.entries()].sort((a, b) => b[1] - a[1])[0];
        if (topErr) {
            insights.push(
                `Most frequent failure is ${topErr[0]} (${topErr[1]} occurrences).`
            );
        }
        const topLine = [...lineCounts.entries()].sort((a, b) => b[1] - a[1])[0];
        if (topLine) {
            const [pid, lineLabel, lineText] = topLine[0].split("|");
            const title = PROBLEM_TITLE_MAP.get(pid) || pid;
            insights.push(
                `Common stuck spot: ${title} ${lineLabel}${lineText ? ` ("${lineText}")` : ""} failed ${topLine[1]} times.`
            );
        }
    }

    const pred = data.prediction;
    if (pred && pred.total > 0) {
        const hasVal = typeof pred.valueAccuracy === "number";
        const hasBranch = typeof pred.branchAccuracy === "number";
        const valPct = formatPct(pred.valueAccuracy);
        const branchPct = formatPct(pred.branchAccuracy);
        if (hasVal && hasBranch) {
            if (pred.branchAccuracy + 10 < pred.valueAccuracy) {
                insights.push(
                    `Students predict variable values (${valPct}) better than which line runs next (${branchPct}) — consider reviewing loop/branch conditions.`
                );
            } else if (pred.valueAccuracy + 10 < pred.branchAccuracy) {
                insights.push(
                    `Students trace control flow (${branchPct}) better than variable updates (${valPct}) — consider walking through state changes.`
                );
            } else {
                insights.push(
                    `Prediction accuracy is balanced: ${valPct} on variable values and ${branchPct} on next-line control flow.`
                );
            }
        }
    }

    const hist = data.hintsHistogram || {};
    const threeHints = hist["3"] || 0;
    const totalHinted = (hist["0"] || 0) + (hist["1"] || 0) + (hist["2"] || 0) + threeHints;
    if (totalHinted > 0 && threeHints / totalHinted >= 0.25) {
        insights.push(
            `${formatPct((threeHints / totalHinted) * 100)} of attempts used all 3 hints — a guided live walkthrough may help.`
        );
    }

    return insights;
}

export default function DsaTeacherDashboardPage() {
    const { code } = useParams();
    const [searchParams] = useSearchParams();
    const teacherKey = searchParams.get("key") || "";

    const [includeDemo, setIncludeDemo] = useState(true);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [seeding, setSeeding] = useState(false);
    const [error, setError] = useState("");

    const fetchSummary = useCallback(
        async (isBackground = false) => {
            if (!code || !teacherKey) {
                setError("Missing teacher key in URL. Use the private link created for this class.");
                setLoading(false);
                return;
            }
            if (!isBackground) setRefreshing(true);
            try {
                const res = await apiClient.get(
                    `/api/v1/dsa/classes/${encodeURIComponent(code)}/summary`,
                    {
                        params: {
                            key: teacherKey,
                            includeDemo,
                        },
                    }
                );
                setData(res.data);
                setError("");
            } catch (err) {
                const status = err?.response?.status;
                if (status === 403) {
                    setError("Invalid teacher key. Please check your private dashboard link.");
                } else if (status === 404) {
                    setError(`Class "${code}" was not found.`);
                } else {
                    setError("Could not load class summary. Please try refreshing.");
                }
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [code, teacherKey, includeDemo]
    );

    useEffect(() => {
        setLoading(true);
        void fetchSummary(false);
        const timer = setInterval(() => {
            void fetchSummary(true);
        }, 10000);
        return () => clearInterval(timer);
    }, [fetchSummary]);

    const handleSeedDemo = async () => {
        if (!code || !teacherKey) return;
        setSeeding(true);
        try {
            await apiClient.post(
                `/api/v1/dsa/classes/${encodeURIComponent(code)}/seed-demo`,
                null,
                { params: { key: teacherKey } }
            );
            setIncludeDemo(true);
            await fetchSummary(false);
        } catch {
            setError("Could not seed demo data.");
        } finally {
            setSeeding(false);
        }
    };

    const stuckSummary = useMemo(() => {
        if (!data?.perProblem) return { topErrors: [], topLines: [] };
        const errMap = new Map();
        const lineMap = new Map();
        let totalErrs = 0;

        for (const p of data.perProblem) {
            for (const e of p.topErrors || []) {
                totalErrs += e.count;
                errMap.set(e.errorType, (errMap.get(e.errorType) || 0) + e.count);
            }
            for (const l of p.topLines || []) {
                const key = `${p.problemId}::${l.line}::${l.lineText || ""}`;
                const prev = lineMap.get(key) || {
                    problemId: p.problemId,
                    line: l.line,
                    lineText: l.lineText,
                    count: 0,
                };
                prev.count += l.count;
                lineMap.set(key, prev);
            }
        }

        const topErrors = [...errMap.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([errorType, count]) => ({
                errorType,
                count,
                share: totalErrs > 0 ? (count / totalErrs) * 100 : 0,
            }));

        const topLines = [...lineMap.values()]
            .sort((a, b) => b.count - a.count)
            .slice(0, 6);

        return { topErrors, topLines };
    }, [data]);

    const insights = useMemo(() => buildInsights(data), [data]);

    const csvHref = `/api/v1/dsa/classes/${encodeURIComponent(
        code || ""
    )}/export.csv?key=${encodeURIComponent(teacherKey)}&includeDemo=${includeDemo}`;

    const isEmpty =
        data && data.attempts === 0 && (data.prediction?.total || 0) === 0;

    const hist = data?.hintsHistogram || { "0": 0, "1": 0, "2": 0, "3": 0 };
    const histMax = Math.max(
        1,
        hist["0"] || 0,
        hist["1"] || 0,
        hist["2"] || 0,
        hist["3"] || 0
    );

    return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
            <HeaderBar />

            <main
                className="page-enter"
                style={{
                    maxWidth: "1160px",
                    margin: "0 auto",
                    padding: "var(--space-5) var(--space-4)",
                    width: "100%",
                    flex: 1,
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "var(--space-3)",
                        marginBottom: "var(--space-4)",
                    }}
                >
                    <Link
                        to="/dsa/teacher"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "13px",
                            color: "var(--text-secondary)",
                            textDecoration: "none",
                        }}
                    >
                        <span aria-hidden="true">←</span>
                        Teacher View
                    </Link>

                    {data ? (
                        <div
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "var(--space-2)",
                                flexWrap: "wrap",
                            }}
                        >
                            {data.hasDemo ? (
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setIncludeDemo((v) => !v)}
                                    style={{ fontSize: "12px", padding: "6px 12px" }}
                                >
                                    {includeDemo ? "Hide demo rows" : "Show demo rows"}
                                </button>
                            ) : null}
                            {data.demoSeedEnabled ? (
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={handleSeedDemo}
                                    disabled={seeding}
                                    style={{ fontSize: "12px", padding: "6px 12px" }}
                                >
                                    {seeding ? "Seeding..." : "Load demo data"}
                                </button>
                            ) : null}
                            <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => void fetchSummary(false)}
                                disabled={refreshing}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    fontSize: "12px",
                                    padding: "6px 12px",
                                }}
                            >
                                <IconRotate size={14} />
                                {refreshing ? "Refreshing..." : "Refresh"}
                            </button>
                            <a
                                href={csvHref}
                                download
                                className="btn btn-primary"
                                style={{
                                    fontSize: "12px",
                                    padding: "6px 12px",
                                    textDecoration: "none",
                                }}
                            >
                                Download CSV
                            </a>
                        </div>
                    ) : null}
                </div>

                {loading && !data ? (
                    <div
                        className="glass-panel"
                        style={{
                            padding: "var(--space-6)",
                            borderRadius: "var(--radius-xl)",
                            color: "var(--text-muted)",
                        }}
                    >
                        Loading class dashboard...
                    </div>
                ) : error ? (
                    <div
                        className="glass-panel"
                        style={{
                            padding: "var(--space-6)",
                            borderRadius: "var(--radius-xl)",
                            border: "1px solid rgba(248, 113, 113, 0.35)",
                        }}
                    >
                        <h2 style={{ margin: "0 0 8px", color: "#f87171", fontSize: "18px" }}>
                            Unable to open dashboard
                        </h2>
                        <p style={{ margin: "0 0 16px", color: "var(--text-muted)", fontSize: "14px" }}>
                            {error}
                        </p>
                        <Link to="/dsa/teacher" className="btn btn-primary" style={{ textDecoration: "none" }}>
                            Create a new class
                        </Link>
                    </div>
                ) : data ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
                        {/* Header */}
                        <section
                            className="glass-panel"
                            style={{
                                padding: "var(--space-5)",
                                borderRadius: "var(--radius-xl)",
                                border: "1px solid var(--border-subtle)",
                                display: "flex",
                                flexWrap: "wrap",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "var(--space-3)",
                            }}
                        >
                            <div>
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "8px",
                                        flexWrap: "wrap",
                                        marginBottom: "4px",
                                    }}
                                >
                                    <span
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "5px",
                                            fontSize: "12px",
                                            fontWeight: 600,
                                            color: "var(--accent)",
                                            textTransform: "uppercase",
                                        }}
                                    >
                                        <IconLayers size={14} />
                                        Class Code:{" "}
                                        <span style={{ fontFamily: "var(--font-mono)" }}>
                                            {data.code}
                                        </span>
                                    </span>
                                    {data.hasDemo && includeDemo ? (
                                        <span
                                            style={{
                                                fontSize: "11px",
                                                fontWeight: 600,
                                                padding: "2px 8px",
                                                borderRadius: "999px",
                                                background: "rgba(245, 158, 11, 0.16)",
                                                color: "#fbbf24",
                                                border: "1px solid rgba(245, 158, 11, 0.35)",
                                            }}
                                        >
                                            Demo data
                                        </span>
                                    ) : null}
                                </div>
                                <h1
                                    style={{
                                        margin: 0,
                                        fontSize: "clamp(20px, 3vw, 26px)",
                                        fontWeight: 700,
                                        color: "var(--text)",
                                    }}
                                >
                                    {data.name}
                                </h1>
                            </div>

                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                                Auto-refreshes every 10s
                            </div>
                        </section>

                        {/* Summary Cards */}
                        <section
                            style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                                gap: "var(--space-3)",
                            }}
                        >
                            {[
                                { label: "Students", value: String(data.students ?? 0) },
                                { label: "Attempts", value: String(data.attempts ?? 0) },
                                { label: "Pass rate", value: formatPct(data.passRate) },
                                {
                                    label: "Last activity",
                                    value: formatRelativeTime(data.lastEventAt),
                                },
                            ].map((card) => (
                                <div
                                    key={card.label}
                                    className="glass-panel"
                                    style={{
                                        padding: "var(--space-4)",
                                        borderRadius: "var(--radius-lg)",
                                        border: "1px solid var(--border-subtle)",
                                    }}
                                >
                                    <div
                                        style={{
                                            fontSize: "12px",
                                            color: "var(--text-muted)",
                                            marginBottom: "6px",
                                        }}
                                    >
                                        {card.label}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: "22px",
                                            fontWeight: 700,
                                            color: "var(--text)",
                                        }}
                                    >
                                        {card.value}
                                    </div>
                                </div>
                            ))}
                        </section>

                        {isEmpty ? (
                            <section
                                className="glass-panel"
                                style={{
                                    padding: "var(--space-6)",
                                    borderRadius: "var(--radius-xl)",
                                    border: "1px solid var(--border-subtle)",
                                    textAlign: "center",
                                }}
                            >
                                <h2
                                    style={{
                                        margin: "0 0 8px",
                                        fontSize: "18px",
                                        color: "var(--text)",
                                    }}
                                >
                                    Waiting for student activity
                                </h2>
                                <p
                                    style={{
                                        margin: "0 auto 16px",
                                        maxWidth: "480px",
                                        fontSize: "14px",
                                        color: "var(--text-muted)",
                                        lineHeight: 1.55,
                                    }}
                                >
                                    Ask students to open <strong>DSA Lab</strong>, click{" "}
                                    <strong>Join a class</strong>, and enter code{" "}
                                    <strong style={{ fontFamily: "var(--font-mono)", color: "#4ade80" }}>
                                        {data.code}
                                    </strong>
                                    . Summary metrics will appear here automatically.
                                </p>
                                {data.demoSeedEnabled ? (
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={handleSeedDemo}
                                        disabled={seeding}
                                    >
                                        {seeding ? "Loading demo data..." : "Load demo data"}
                                    </button>
                                ) : null}
                            </section>
                        ) : (
                            <>
                                {/* Per-problem table */}
                                <section
                                    className="glass-panel"
                                    style={{
                                        padding: "var(--space-5)",
                                        borderRadius: "var(--radius-xl)",
                                        border: "1px solid var(--border-subtle)",
                                    }}
                                >
                                    <h2
                                        style={{
                                            margin: "0 0 var(--space-3)",
                                            fontSize: "16px",
                                            fontWeight: 700,
                                            color: "var(--text)",
                                        }}
                                    >
                                        Per-Problem Breakdown
                                    </h2>
                                    <div style={{ overflowX: "auto" }}>
                                        <table
                                            style={{
                                                width: "100%",
                                                borderCollapse: "collapse",
                                                fontSize: "13px",
                                                minWidth: "600px",
                                            }}
                                        >
                                            <thead>
                                                <tr
                                                    style={{
                                                        borderBottom: "1px solid var(--border-subtle)",
                                                        color: "var(--text-muted)",
                                                        textAlign: "left",
                                                    }}
                                                >
                                                    <th style={{ padding: "8px 10px" }}>Problem</th>
                                                    <th style={{ padding: "8px 10px" }}>Students</th>
                                                    <th style={{ padding: "8px 10px" }}>Attempts</th>
                                                    <th style={{ padding: "8px 10px" }}>Pass rate</th>
                                                    <th style={{ padding: "8px 10px" }}>Error rate</th>
                                                    <th style={{ padding: "8px 10px" }}>Avg hints</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {(data.perProblem || []).map((row) => (
                                                    <tr
                                                        key={row.problemId}
                                                        style={{
                                                            borderBottom: "1px solid rgba(148,163,184,0.12)",
                                                        }}
                                                    >
                                                        <td
                                                            style={{
                                                                padding: "10px",
                                                                fontWeight: 600,
                                                                color: "var(--text)",
                                                            }}
                                                        >
                                                            {PROBLEM_TITLE_MAP.get(row.problemId) ||
                                                                row.problemId}
                                                        </td>
                                                        <td style={{ padding: "10px" }}>{row.students}</td>
                                                        <td style={{ padding: "10px" }}>{row.attempts}</td>
                                                        <td style={{ padding: "10px" }}>
                                                            <div
                                                                style={{
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    gap: "8px",
                                                                }}
                                                            >
                                                                <SvgBar
                                                                    percent={row.passRate}
                                                                    color="#4ade80"
                                                                    width={72}
                                                                    height={8}
                                                                    label={`Pass rate ${formatPct(row.passRate)}`}
                                                                />
                                                                <span>{formatPct(row.passRate)}</span>
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: "10px" }}>
                                                            <div
                                                                style={{
                                                                    display: "flex",
                                                                    alignItems: "center",
                                                                    gap: "8px",
                                                                }}
                                                            >
                                                                <SvgBar
                                                                    percent={row.errorRate}
                                                                    color="#f87171"
                                                                    width={72}
                                                                    height={8}
                                                                    label={`Error rate ${formatPct(row.errorRate)}`}
                                                                />
                                                                <span>{formatPct(row.errorRate)}</span>
                                                            </div>
                                                        </td>
                                                        <td style={{ padding: "10px" }}>
                                                            {(row.avgHints ?? 0).toFixed(2)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>

                                {/* Where the class gets stuck + Prediction + Hints */}
                                <section
                                    style={{
                                        display: "grid",
                                        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                                        gap: "var(--space-4)",
                                    }}
                                >
                                    {/* Where the class gets stuck */}
                                    <div
                                        className="glass-panel"
                                        style={{
                                            padding: "var(--space-5)",
                                            borderRadius: "var(--radius-xl)",
                                            border: "1px solid var(--border-subtle)",
                                        }}
                                    >
                                        <h2
                                            style={{
                                                margin: "0 0 var(--space-3)",
                                                fontSize: "16px",
                                                fontWeight: 700,
                                                color: "var(--text)",
                                            }}
                                        >
                                            Where the class gets stuck
                                        </h2>

                                        {stuckSummary.topErrors.length === 0 &&
                                        stuckSummary.topLines.length === 0 ? (
                                            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
                                                No errors recorded yet.
                                            </p>
                                        ) : (
                                            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                                                {stuckSummary.topErrors.length > 0 ? (
                                                    <div>
                                                        <div
                                                            style={{
                                                                fontSize: "12px",
                                                                fontWeight: 600,
                                                                color: "var(--text-muted)",
                                                                marginBottom: "8px",
                                                            }}
                                                        >
                                                            Top errors
                                                        </div>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                            {stuckSummary.topErrors.map((err) => (
                                                                <div
                                                                    key={err.errorType}
                                                                    style={{
                                                                        display: "flex",
                                                                        alignItems: "center",
                                                                        justifyContent: "space-between",
                                                                        gap: "8px",
                                                                        fontSize: "13px",
                                                                    }}
                                                                >
                                                                    <span
                                                                        style={{
                                                                            fontFamily: "var(--font-mono)",
                                                                            color: "#fca5a5",
                                                                        }}
                                                                    >
                                                                        {err.errorType}
                                                                    </span>
                                                                    <div
                                                                        style={{
                                                                            display: "flex",
                                                                            alignItems: "center",
                                                                            gap: "8px",
                                                                        }}
                                                                    >
                                                                        <SvgBar
                                                                            percent={err.share}
                                                                            color="#f87171"
                                                                            width={64}
                                                                            height={7}
                                                                        />
                                                                        <span style={{ color: "var(--text-muted)", minWidth: "56px", textAlign: "right" }}>
                                                                            {err.count} ({formatPct(err.share)})
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ) : null}

                                                {stuckSummary.topLines.length > 0 ? (
                                                    <div>
                                                        <div
                                                            style={{
                                                                fontSize: "12px",
                                                                fontWeight: 600,
                                                                color: "var(--text-muted)",
                                                                marginBottom: "8px",
                                                            }}
                                                        >
                                                            Top failing lines
                                                        </div>
                                                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                                            {stuckSummary.topLines.map((ln, idx) => (
                                                                <div
                                                                    key={`${ln.problemId}-${ln.line}-${idx}`}
                                                                    style={{
                                                                        padding: "8px 10px",
                                                                        borderRadius: "var(--radius-md)",
                                                                        background: "rgba(15, 23, 42, 0.55)",
                                                                        border: "1px solid var(--border-subtle)",
                                                                        fontSize: "12px",
                                                                    }}
                                                                >
                                                                    <div
                                                                        style={{
                                                                            display: "flex",
                                                                            justifyContent: "space-between",
                                                                            color: "var(--text-muted)",
                                                                            marginBottom: "3px",
                                                                        }}
                                                                    >
                                                                        <span>
                                                                            {PROBLEM_TITLE_MAP.get(ln.problemId) ||
                                                                                ln.problemId}{" "}
                                                                            · Line {ln.line}
                                                                        </span>
                                                                        <span>{ln.count}×</span>
                                                                    </div>
                                                                    {ln.lineText ? (
                                                                        <code
                                                                            style={{
                                                                                fontFamily: "var(--font-mono)",
                                                                                color: "var(--text-primary)",
                                                                                wordBreak: "break-word",
                                                                            }}
                                                                        >
                                                                            {ln.lineText}
                                                                        </code>
                                                                    ) : null}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ) : null}
                                            </div>
                                        )}
                                    </div>

                                    {/* Prediction & Hints column */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                                        {/* Prediction Card */}
                                        <div
                                            className="glass-panel"
                                            style={{
                                                padding: "var(--space-5)",
                                                borderRadius: "var(--radius-xl)",
                                                border: "1px solid var(--border-subtle)",
                                            }}
                                        >
                                            <h2
                                                style={{
                                                    margin: "0 0 var(--space-3)",
                                                    fontSize: "16px",
                                                    fontWeight: 700,
                                                    color: "var(--text)",
                                                }}
                                            >
                                                Predict-then-Reveal Accuracy
                                            </h2>
                                            {data.prediction?.total > 0 ? (
                                                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                                                    {[
                                                        {
                                                            label: "Variable value",
                                                            ratio: data.prediction.valueAccuracy,
                                                            color: "#38bdf8",
                                                        },
                                                        {
                                                            label: "Which line runs next",
                                                            ratio: data.prediction.branchAccuracy,
                                                            color: "#a78bfa",
                                                        },
                                                    ].map((item) => (
                                                        <div key={item.label}>
                                                            <div
                                                                style={{
                                                                    display: "flex",
                                                                    justifyContent: "space-between",
                                                                    fontSize: "13px",
                                                                    marginBottom: "4px",
                                                                }}
                                                            >
                                                                <span>{item.label}</span>
                                                                <strong>{formatPct(item.ratio)}</strong>
                                                            </div>
                                                            <SvgBar
                                                                percent={item.ratio}
                                                                color={item.color}
                                                                width={260}
                                                                height={10}
                                                                label={`${item.label} ${formatPct(item.ratio)}`}
                                                            />
                                                        </div>
                                                    ))}
                                                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                                                        {data.prediction.correct} / {data.prediction.total} predictions
                                                        correct
                                                    </div>
                                                </div>
                                            ) : (
                                                <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
                                                    No prediction sessions recorded yet.
                                                </p>
                                            )}
                                        </div>

                                        {/* Hints Histogram */}
                                        <div
                                            className="glass-panel"
                                            style={{
                                                padding: "var(--space-5)",
                                                borderRadius: "var(--radius-xl)",
                                                border: "1px solid var(--border-subtle)",
                                            }}
                                        >
                                            <h2
                                                style={{
                                                    margin: "0 0 var(--space-3)",
                                                    fontSize: "16px",
                                                    fontWeight: 700,
                                                    color: "var(--text)",
                                                }}
                                            >
                                                Hints Used per Attempt
                                            </h2>
                                            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                                                {["0", "1", "2", "3"].map((bucket) => {
                                                    const count = hist[bucket] || 0;
                                                    return (
                                                        <div
                                                            key={bucket}
                                                            style={{
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: "10px",
                                                                fontSize: "13px",
                                                            }}
                                                        >
                                                            <span style={{ minWidth: "56px", color: "var(--text-secondary)" }}>
                                                                {bucket} {bucket === "1" ? "hint" : "hints"}
                                                            </span>
                                                            <div style={{ flex: 1 }}>
                                                                <SvgBar
                                                                    percent={(count / histMax) * 100}
                                                                    color="#fbbf24"
                                                                    width={200}
                                                                    height={10}
                                                                    label={`${bucket} hints: ${count}`}
                                                                />
                                                            </div>
                                                            <span style={{ minWidth: "28px", textAlign: "right" }}>
                                                                {count}
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                {/* Deterministic Insights */}
                                {insights.length > 0 ? (
                                    <section
                                        className="glass-panel"
                                        style={{
                                            padding: "var(--space-5)",
                                            borderRadius: "var(--radius-xl)",
                                            border: "1px solid var(--border-subtle)",
                                        }}
                                    >
                                        <h2
                                            style={{
                                                margin: "0 0 var(--space-3)",
                                                fontSize: "16px",
                                                fontWeight: 700,
                                                color: "var(--text)",
                                            }}
                                        >
                                            Insights
                                        </h2>
                                        <ul
                                            style={{
                                                margin: 0,
                                                paddingLeft: "18px",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: "6px",
                                                fontSize: "13.5px",
                                                color: "var(--text-secondary)",
                                                lineHeight: 1.5,
                                            }}
                                        >
                                            {insights.map((line, i) => (
                                                <li key={i}>{line}</li>
                                            ))}
                                        </ul>
                                    </section>
                                ) : null}
                            </>
                        )}
                    </div>
                ) : null}
            </main>
        </div>
    );
}
