import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import GlassPanel from "../../../shared/GlassPanel";
import apiClient from "../../../api/client";
import curatedPatterns from "./curated.json";
import problems from "../challenge/problems.json";
import { IconCheck, IconCube, IconTarget, IconZap } from "../../../shared/Icons";

const CF_HANDLE_KEY = "dsa.cfHandle";
const LC_DONE_KEY = "dsa.lcDone";
const LC_BOOKMARKS_KEY = "dsa.lcBookmarks";

const PROBLEM_BY_ID = new Map(
    (Array.isArray(problems) ? problems : []).map((p) => [p.id, p])
);

function readStringSet(key) {
    try {
        const raw = window.localStorage.getItem(key);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr : []);
    } catch {
        return new Set();
    }
}

function writeStringSet(key, set) {
    try {
        window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch {
        // ignore storage errors
    }
}

function getTodayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function ProgressRing({ done, total, size = 20 }) {
    const r = (size - 4) / 2;
    const circ = 2 * Math.PI * r;
    const ratio = total > 0 ? Math.min(1, done / total) : 0;
    const dashOffset = circ * (1 - ratio);

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            aria-label={`${done} of ${total} done`}
            style={{ flexShrink: 0 }}
        >
            <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="rgba(148, 163, 184, 0.25)"
                strokeWidth="2.5"
            />
            {ratio > 0 ? (
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={r}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeDasharray={circ}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
            ) : null}
        </svg>
    );
}

export default function DsaPracticePage() {
    const [searchParams] = useSearchParams();
    const initialPattern = searchParams.get("pattern");

    const [selectedId, setSelectedId] = useState(() => {
        if (initialPattern && curatedPatterns.some((p) => p.id === initialPattern)) {
            return initialPattern;
        }
        return curatedPatterns[0]?.id || "binary-search";
    });

    const pattern = useMemo(
        () => curatedPatterns.find((p) => p.id === selectedId) || curatedPatterns[0],
        [selectedId]
    );

    const [minRating, setMinRating] = useState(800);
    const [maxRating, setMaxRating] = useState(1400);
    const [cfState, setCfState] = useState({
        loading: false,
        source: "none",
        fetchedAt: null,
        problems: [],
        error: "",
    });

    const [handleInput, setHandleInput] = useState("");
    const [connectedHandle, setConnectedHandle] = useState(() => {
        try {
            return window.localStorage.getItem(CF_HANDLE_KEY) || "";
        } catch {
            return "";
        }
    });
    const [userProfile, setUserProfile] = useState({
        loading: false,
        data: null,
        error: "",
    });

    const [lcDone, setLcDone] = useState(() => readStringSet(LC_DONE_KEY));
    const [lcBookmarks, setLcBookmarks] = useState(() => readStringSet(LC_BOOKMARKS_KEY));

    const fetchCfProblems = useCallback(async () => {
        if (!pattern) return;
        const primaryTag = pattern.cfTags?.[0] || "";
        if (!primaryTag) {
            setCfState({
                loading: false,
                source: "none",
                fetchedAt: null,
                problems: [],
                error: "",
            });
            return;
        }
        setCfState((prev) => ({ ...prev, loading: true, error: "" }));
        try {
            const res = await apiClient.get("/api/v1/dsa/practice/cf/problems", {
                params: {
                    tag: primaryTag,
                    minRating,
                    maxRating,
                    limit: 20,
                },
            });
            setCfState({
                loading: false,
                source: res.data?.source || "none",
                fetchedAt: res.data?.fetchedAt || null,
                problems: Array.isArray(res.data?.problems) ? res.data.problems : [],
                error: "",
            });
        } catch {
            setCfState({
                loading: false,
                source: "none",
                fetchedAt: null,
                problems: [],
                error: "Could not load Codeforces problems right now.",
            });
        }
    }, [pattern, minRating, maxRating]);

    useEffect(() => {
        void fetchCfProblems();
    }, [fetchCfProblems]);

    const fetchCfUser = useCallback(async (handle) => {
        if (!handle) {
            setUserProfile({ loading: false, data: null, error: "" });
            return;
        }
        setUserProfile({ loading: true, data: null, error: "" });
        try {
            const res = await apiClient.get(
                `/api/v1/dsa/practice/cf/user/${encodeURIComponent(handle)}`
            );
            setUserProfile({ loading: false, data: res.data, error: "" });
        } catch (err) {
            const detail = err?.response?.data?.detail;
            setUserProfile({
                loading: false,
                data: null,
                error:
                    typeof detail === "string"
                        ? detail
                        : "Could not load Codeforces profile. Check the handle and try again.",
            });
        }
    }, []);

    useEffect(() => {
        if (connectedHandle) {
            void fetchCfUser(connectedHandle);
        }
    }, [connectedHandle, fetchCfUser]);

    const handleConnect = (e) => {
        e.preventDefault();
        const trimmed = handleInput.trim();
        if (!trimmed) return;
        try {
            window.localStorage.setItem(CF_HANDLE_KEY, trimmed);
        } catch {
            // ignore
        }
        setConnectedHandle(trimmed);
        setHandleInput("");
    };

    const handleDisconnect = () => {
        try {
            window.localStorage.removeItem(CF_HANDLE_KEY);
        } catch {
            // ignore
        }
        setConnectedHandle("");
        setUserProfile({ loading: false, data: null, error: "" });
    };

    const toggleLcDone = (slug) => {
        setLcDone((prev) => {
            const next = new Set(prev);
            if (next.has(slug)) next.delete(slug);
            else next.add(slug);
            writeStringSet(LC_DONE_KEY, next);
            return next;
        });
    };

    const toggleLcBookmark = (slug) => {
        setLcBookmarks((prev) => {
            const next = new Set(prev);
            if (next.has(slug)) next.delete(slug);
            else next.add(slug);
            writeStringSet(LC_BOOKMARKS_KEY, next);
            return next;
        });
    };

    const solvedCfSet = useMemo(
        () => new Set(userProfile.data?.solved || []),
        [userProfile.data]
    );

    const dailyPick = useMemo(() => {
        if (!pattern) return null;
        const pool = [
            ...(cfState.problems || []).map((p) => ({
                kind: "Codeforces",
                title: `${p.contestId}${p.index}. ${p.name}`,
                meta: p.rating ? `Rating ${p.rating}` : "Unrated",
                url: p.url,
            })),
            ...(pattern.leetcode || []).map((l) => ({
                kind: "LeetCode",
                title: l.title,
                meta: l.difficulty,
                url: `https://leetcode.com/problems/${l.slug}/`,
            })),
        ];
        if (pool.length === 0) return null;
        const idx = hashString(`${getTodayDateKey()}:${pattern.id}`) % pool.length;
        return pool[idx];
    }, [pattern, cfState.problems]);

    const patternChallenges = useMemo(
        () =>
            (pattern?.challengeIds || [])
                .map((id) => PROBLEM_BY_ID.get(id))
                .filter(Boolean),
        [pattern]
    );

    const topTagMax = useMemo(() => {
        const list = userProfile.data?.byTag || [];
        return Math.max(1, ...list.map((t) => t.count));
    }, [userProfile.data]);

    return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
            <HeaderBar />

            <main
                className="page-enter"
                style={{
                    maxWidth: "1180px",
                    margin: "0 auto",
                    padding: "var(--space-5) var(--space-4)",
                    width: "100%",
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    gap: "var(--space-5)",
                }}
            >
                {/* Header + Optional CF Handle Connect */}
                <section
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "flex-end",
                        justifyContent: "space-between",
                        gap: "var(--space-4)",
                    }}
                >
                    <div>
                        <Link
                            to="/dsa"
                            style={{
                                fontSize: "13px",
                                color: "var(--text-muted)",
                                textDecoration: "none",
                                display: "inline-block",
                                marginBottom: "6px",
                            }}
                        >
                            ← Back to DSA Lab
                        </Link>
                        <h1
                            style={{
                                margin: "0 0 6px",
                                fontSize: "clamp(22px, 3vw, 30px)",
                                fontWeight: 700,
                                color: "var(--text)",
                            }}
                        >
                            Practice Hub
                        </h1>
                        <p style={{ margin: 0, fontSize: "14px", color: "var(--text-muted)" }}>
                            Pick a pattern to visualize it, solve PrismEd challenges, and practice on
                            Codeforces &amp; LeetCode.
                        </p>
                    </div>

                    <form
                        onSubmit={handleConnect}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                        }}
                    >
                        {connectedHandle ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <span
                                    style={{
                                        fontSize: "13px",
                                        fontFamily: "var(--font-mono)",
                                        color: "#38bdf8",
                                        padding: "6px 10px",
                                        borderRadius: "var(--radius)",
                                        background: "rgba(56, 189, 248, 0.1)",
                                        border: "1px solid rgba(56, 189, 248, 0.3)",
                                    }}
                                >
                                    CF: {connectedHandle}
                                </span>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={handleDisconnect}
                                    style={{ fontSize: "12px", padding: "6px 10px" }}
                                >
                                    Disconnect
                                </button>
                            </div>
                        ) : (
                            <>
                                <input
                                    type="text"
                                    value={handleInput}
                                    onChange={(e) => setHandleInput(e.target.value)}
                                    placeholder="Codeforces handle"
                                    aria-label="Connect Codeforces handle"
                                    style={{
                                        padding: "7px 12px",
                                        borderRadius: "var(--radius)",
                                        border: "1px solid var(--border)",
                                        background: "var(--surface-0)",
                                        color: "var(--text)",
                                        fontSize: "13px",
                                        width: "170px",
                                    }}
                                />
                                <button type="submit" className="btn btn-secondary" style={{ fontSize: "13px" }}>
                                    Connect handle
                                </button>
                            </>
                        )}
                    </form>
                </section>

                {/* CF User Profile Card (when connected) */}
                {connectedHandle ? (
                    <GlassPanel style={{ padding: "var(--space-4)" }}>
                        {userProfile.loading ? (
                            <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                                Loading Codeforces profile for {connectedHandle}...
                            </div>
                        ) : userProfile.error ? (
                            <div style={{ fontSize: "13px", color: "#f87171" }}>
                                {userProfile.error}
                            </div>
                        ) : userProfile.data ? (
                            <div
                                style={{
                                    display: "grid",
                                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                                    gap: "var(--space-4)",
                                    alignItems: "center",
                                }}
                            >
                                <div>
                                    <div style={{ fontSize: "12px", color: "var(--text-muted)", textTransform: "capitalize" }}>
                                        {userProfile.data.rank || "Unranked"}
                                    </div>
                                    <div style={{ fontSize: "20px", fontWeight: 700, color: "var(--text)" }}>
                                        {userProfile.data.handle}
                                    </div>
                                    <div style={{ fontSize: "13px", color: "var(--text-secondary)", marginTop: "4px" }}>
                                        Rating: <strong>{userProfile.data.rating ?? "—"}</strong> · Solved:{" "}
                                        <strong>{userProfile.data.solvedCount}</strong>
                                    </div>
                                </div>

                                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                    <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                                        Top solved tags
                                    </div>
                                    {(userProfile.data.byTag || []).slice(0, 5).map((t) => (
                                        <div
                                            key={t.tag}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "8px",
                                                fontSize: "12px",
                                            }}
                                        >
                                            <span style={{ minWidth: "110px", color: "var(--text-secondary)" }}>
                                                {t.tag}
                                            </span>
                                            <div
                                                style={{
                                                    flex: 1,
                                                    height: "6px",
                                                    borderRadius: "999px",
                                                    background: "rgba(148,163,184,0.18)",
                                                    overflow: "hidden",
                                                }}
                                            >
                                                <div
                                                    style={{
                                                        width: `${Math.round((t.count / topTagMax) * 100)}%`,
                                                        height: "100%",
                                                        background: "#38bdf8",
                                                    }}
                                                />
                                            </div>
                                            <span style={{ minWidth: "24px", textAlign: "right", color: "var(--text-muted)" }}>
                                                {t.count}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : null}
                    </GlassPanel>
                ) : null}

                {/* Pattern Chips */}
                <section
                    style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "var(--space-2)",
                    }}
                >
                    {curatedPatterns.map((p) => {
                        const active = p.id === pattern.id;
                        const total = p.leetcode?.length || 0;
                        const done = (p.leetcode || []).filter((l) => lcDone.has(l.slug)).length;
                        return (
                            <button
                                key={p.id}
                                type="button"
                                onClick={() => setSelectedId(p.id)}
                                className="glass-control"
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    padding: "8px 14px",
                                    borderRadius: "999px",
                                    border: `1px solid ${active ? "var(--accent)" : "var(--border)"}`,
                                    background: active ? "var(--accent-soft)" : "var(--surface-0)",
                                    color: active ? "var(--accent-hover)" : "var(--text-secondary)",
                                    fontSize: "13px",
                                    fontWeight: active ? 600 : 500,
                                    cursor: "pointer",
                                }}
                            >
                                <ProgressRing done={done} total={total} size={18} />
                                <span>{p.title}</span>
                                <span style={{ fontSize: "11px", opacity: 0.75 }}>
                                    {done}/{total}
                                </span>
                            </button>
                        );
                    })}
                </section>

                {/* Pattern Summary + Daily Pick */}
                <section
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                        gap: "var(--space-4)",
                    }}
                >
                    {/* Block 1: Learn it */}
                    <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "var(--space-3)" }}>
                        <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "var(--accent)", fontWeight: 600, textTransform: "uppercase" }}>
                                <IconCube size={15} />
                                1. Learn it
                            </div>
                            <h2 style={{ margin: "6px 0", fontSize: "18px", color: "var(--text)" }}>
                                {pattern.title}
                            </h2>
                            <p style={{ margin: 0, fontSize: "13.5px", color: "var(--text-muted)", lineHeight: 1.5 }}>
                                {pattern.summary}
                            </p>
                        </div>
                        <Link
                            to={`/dsa/lab?sample=${encodeURIComponent(pattern.sampleId)}`}
                            className="btn btn-primary"
                            style={{ textAlign: "center", textDecoration: "none", fontWeight: 600 }}
                        >
                            Open in 3D Visualizer
                        </Link>
                    </GlassPanel>

                    {/* Block 2: Solve in PrismEd */}
                    <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "var(--success)", fontWeight: 600, textTransform: "uppercase" }}>
                            <IconTarget size={15} />
                            2. Solve in PrismEd
                        </div>
                        {patternChallenges.length > 0 ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                {patternChallenges.map((ch) => (
                                    <Link
                                        key={ch.id}
                                        to={`/dsa/challenge?problem=${encodeURIComponent(ch.id)}`}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            padding: "10px 12px",
                                            borderRadius: "var(--radius)",
                                            background: "var(--surface-0)",
                                            border: "1px solid var(--border)",
                                            color: "var(--text)",
                                            textDecoration: "none",
                                            fontSize: "13.5px",
                                            fontWeight: 600,
                                        }}
                                    >
                                        <span>{ch.title}</span>
                                        <span style={{ fontSize: "12px", color: "var(--accent)" }}>Solve →</span>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)", lineHeight: 1.5 }}>
                                No judged PrismEd challenge for {pattern.title} yet — step through it in the 3D Visualizer and try the curated problems below.
                            </p>
                        )}
                    </GlassPanel>

                    {/* Daily Pick */}
                    <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "var(--space-3)" }}>
                        <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#fbbf24", fontWeight: 600, textTransform: "uppercase" }}>
                                <IconZap size={15} />
                                Daily Pick ({getTodayDateKey()})
                            </div>
                            {dailyPick ? (
                                <>
                                    <div style={{ marginTop: "8px", fontSize: "15px", fontWeight: 700, color: "var(--text)" }}>
                                        {dailyPick.title}
                                    </div>
                                    <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px" }}>
                                        {dailyPick.kind} · {dailyPick.meta}
                                    </div>
                                </>
                            ) : (
                                <p style={{ margin: "8px 0 0", fontSize: "13px", color: "var(--text-muted)" }}>
                                    Select a pattern to get today&apos;s pick.
                                </p>
                            )}
                        </div>
                        {dailyPick ? (
                            <a
                                href={dailyPick.url}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-secondary"
                                style={{ textAlign: "center", textDecoration: "none", fontSize: "13px" }}
                            >
                                Open Daily Pick ↗
                            </a>
                        ) : null}
                    </GlassPanel>
                </section>

                {/* Block 3: Practice on the web */}
                <section
                    style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                        gap: "var(--space-4)",
                    }}
                >
                    {/* Codeforces Live List */}
                    <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <h3 style={{ margin: 0, fontSize: "16px", color: "var(--text)" }}>
                                    3. Codeforces
                                </h3>
                                {pattern.cfTags?.length > 0 && !cfState.loading ? (
                                    <span
                                        style={{
                                            fontSize: "11px",
                                            fontWeight: 600,
                                            padding: "2px 8px",
                                            borderRadius: "999px",
                                            background:
                                                cfState.source === "live"
                                                    ? "rgba(16, 185, 129, 0.15)"
                                                    : cfState.source === "cache"
                                                    ? "rgba(245, 158, 11, 0.15)"
                                                    : "rgba(148, 163, 184, 0.15)",
                                            color:
                                                cfState.source === "live"
                                                    ? "#34d399"
                                                    : cfState.source === "cache"
                                                    ? "#fbbf24"
                                                    : "var(--text-muted)",
                                        }}
                                    >
                                        {cfState.source === "live"
                                            ? "Live"
                                            : cfState.source === "cache"
                                            ? "Saved copy"
                                            : "Offline"}
                                    </span>
                                ) : null}
                            </div>

                            {pattern.cfTags?.length > 0 ? (
                                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12px", color: "var(--text-muted)" }}>
                                    <span>Rating:</span>
                                    <input
                                        type="number"
                                        min={800}
                                        max={maxRating}
                                        step={100}
                                        value={minRating}
                                        onChange={(e) => setMinRating(Number(e.target.value) || 800)}
                                        aria-label="Minimum rating"
                                        style={{
                                            width: "64px",
                                            padding: "3px 6px",
                                            borderRadius: "6px",
                                            border: "1px solid var(--border)",
                                            background: "var(--surface-0)",
                                            color: "var(--text)",
                                            fontSize: "12px",
                                        }}
                                    />
                                    <span>–</span>
                                    <input
                                        type="number"
                                        min={minRating}
                                        max={3500}
                                        step={100}
                                        value={maxRating}
                                        onChange={(e) => setMaxRating(Number(e.target.value) || 1400)}
                                        aria-label="Maximum rating"
                                        style={{
                                            width: "64px",
                                            padding: "3px 6px",
                                            borderRadius: "6px",
                                            border: "1px solid var(--border)",
                                            background: "var(--surface-0)",
                                            color: "var(--text)",
                                            fontSize: "12px",
                                        }}
                                    />
                                </div>
                            ) : null}
                        </div>

                        {pattern.cfTags?.length === 0 ? (
                            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
                                Codeforces doesn&apos;t have a dedicated linked-list tag — use the curated LeetCode list beside this card.
                            </p>
                        ) : cfState.loading ? (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                {[0, 1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        style={{
                                            height: "48px",
                                            borderRadius: "var(--radius)",
                                            background: "rgba(148, 163, 184, 0.12)",
                                        }}
                                    />
                                ))}
                            </div>
                        ) : cfState.source === "none" || cfState.problems.length === 0 ? (
                            <p style={{ margin: 0, fontSize: "13px", color: "var(--text-muted)" }}>
                                {cfState.error || "No Codeforces problems matched this tag and rating range (or offline with no saved copy yet)."}
                            </p>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                                {cfState.problems.map((p) => {
                                    const pid = `${p.contestId}${p.index}`;
                                    const isSolved = solvedCfSet.has(pid);
                                    return (
                                        <div
                                            key={pid}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                gap: "10px",
                                                padding: "10px 12px",
                                                borderRadius: "var(--radius)",
                                                background: "var(--surface-0)",
                                                border: `1px solid ${isSolved ? "rgba(16,185,129,0.45)" : "var(--border)"}`,
                                            }}
                                        >
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13.5px", fontWeight: 600, color: "var(--text)" }}>
                                                    {isSolved ? (
                                                        <span style={{ color: "#10b981", display: "inline-flex" }} title="Solved on Codeforces">
                                                            <IconCheck size={14} />
                                                        </span>
                                                    ) : null}
                                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                        {pid}. {p.name}
                                                    </span>
                                                </div>
                                                <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "3px" }}>
                                                    {p.rating ? `Rating ${p.rating}` : "Unrated"} ·{" "}
                                                    {p.solvedCount.toLocaleString()} solved ·{" "}
                                                    {(p.tags || []).slice(0, 3).join(", ")}
                                                </div>
                                            </div>
                                            <a
                                                href={p.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="btn btn-secondary"
                                                style={{ fontSize: "11.5px", padding: "5px 10px", textDecoration: "none", whiteSpace: "nowrap" }}
                                            >
                                                Open on Codeforces ↗
                                            </a>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </GlassPanel>

                    {/* LeetCode Curated List */}
                    <GlassPanel style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                        <h3 style={{ margin: 0, fontSize: "16px", color: "var(--text)" }}>
                            Curated LeetCode
                        </h3>
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {(pattern.leetcode || []).map((item) => {
                                const done = lcDone.has(item.slug);
                                const bookmarked = lcBookmarks.has(item.slug);
                                const url = `https://leetcode.com/problems/${item.slug}/`;
                                return (
                                    <div
                                        key={item.slug}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "space-between",
                                            flexWrap: "wrap",
                                            gap: "8px",
                                            padding: "10px 12px",
                                            borderRadius: "var(--radius)",
                                            background: "var(--surface-0)",
                                            border: `1px solid ${done ? "rgba(16, 185, 129, 0.45)" : "var(--border)"}`,
                                        }}
                                    >
                                        <div>
                                            <a
                                                href={url}
                                                target="_blank"
                                                rel="noreferrer"
                                                style={{
                                                    fontSize: "13.5px",
                                                    fontWeight: 600,
                                                    color: "var(--text)",
                                                    textDecoration: "none",
                                                }}
                                            >
                                                {item.title} ↗
                                            </a>
                                            <div style={{ fontSize: "11.5px", color: "var(--text-muted)", marginTop: "2px" }}>
                                                {item.difficulty}
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                            <button
                                                type="button"
                                                onClick={() => toggleLcBookmark(item.slug)}
                                                className="glass-control"
                                                style={{
                                                    padding: "4px 8px",
                                                    fontSize: "11px",
                                                    borderColor: bookmarked ? "#fbbf24" : "var(--border)",
                                                    color: bookmarked ? "#fbbf24" : "var(--text-muted)",
                                                }}
                                            >
                                                {bookmarked ? "Saved" : "Bookmark"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => toggleLcDone(item.slug)}
                                                className="glass-control"
                                                style={{
                                                    padding: "4px 8px",
                                                    fontSize: "11px",
                                                    borderColor: done ? "#10b981" : "var(--border)",
                                                    background: done ? "rgba(16, 185, 129, 0.15)" : "transparent",
                                                    color: done ? "#34d399" : "var(--text-muted)",
                                                }}
                                            >
                                                {done ? "Done ✓" : "Mark as done"}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </GlassPanel>
                </section>
            </main>
        </div>
    );
}
