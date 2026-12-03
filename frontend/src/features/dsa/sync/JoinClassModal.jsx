import { useState } from "react";
import apiClient from "../../../api/client";
import {
    flushEvents,
    getClassCode,
    getClassName,
    leaveClass,
    setClassInfo,
} from "./syncEvents";

export default function JoinClassModal({ isOpen, onClose, onClassChange }) {
    const [codeInput, setCodeInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [currentCode, setCurrentCode] = useState(() => getClassCode());
    const [currentName, setCurrentName] = useState(() => getClassName());

    if (!isOpen) return null;

    const handleJoin = async (e) => {
        e.preventDefault();
        const trimmed = codeInput.trim().toUpperCase();
        if (!trimmed) {
            setError("Please enter a class code (e.g. DSA-4F2K).");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const res = await apiClient.get(
                `/api/v1/dsa/classes/${encodeURIComponent(trimmed)}/exists`
            );
            if (!res.data?.ok) {
                setError("Class not found. Check the code with your teacher.");
                return;
            }
            const name = res.data.name || trimmed;
            setClassInfo(trimmed, name);
            setCurrentCode(trimmed);
            setCurrentName(name);
            setCodeInput("");
            onClassChange?.({ code: trimmed, name });
            void flushEvents({ force: true });
            onClose();
        } catch {
            setError("Could not verify class code. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    const handleLeave = () => {
        leaveClass();
        setCurrentCode("");
        setCurrentName("");
        setError("");
        onClassChange?.({ code: "", name: "" });
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-class-title"
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 100,
                background: "rgba(5, 10, 20, 0.72)",
                backdropFilter: "blur(6px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "var(--space-4)",
            }}
            onClick={onClose}
        >
            <div
                className="glass-panel"
                style={{
                    width: "100%",
                    maxWidth: "420px",
                    padding: "var(--space-6)",
                    borderRadius: "var(--radius-xl)",
                    border: "1px solid var(--border-subtle)",
                    background: "var(--bg-elevated, #0f172a)",
                }}
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "var(--space-3)",
                    }}
                >
                    <h2
                        id="join-class-title"
                        style={{
                            margin: 0,
                            fontSize: "1.15rem",
                            fontWeight: 700,
                            color: "var(--text-primary)",
                        }}
                    >
                        Join a class
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--text-secondary)",
                            fontSize: "1.2rem",
                            cursor: "pointer",
                            padding: "4px 8px",
                        }}
                    >
                        ×
                    </button>
                </div>

                {currentCode ? (
                    <div
                        style={{
                            padding: "var(--space-3) var(--space-4)",
                            borderRadius: "var(--radius-lg)",
                            background: "rgba(34, 197, 94, 0.08)",
                            border: "1px solid rgba(34, 197, 94, 0.3)",
                            marginBottom: "var(--space-4)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "var(--space-3)",
                        }}
                    >
                        <div>
                            <div
                                style={{
                                    fontSize: "0.75rem",
                                    color: "var(--text-secondary)",
                                }}
                            >
                                Joined class
                            </div>
                            <div
                                style={{
                                    fontWeight: 600,
                                    color: "var(--text-primary)",
                                    fontSize: "0.95rem",
                                }}
                            >
                                {currentName || currentCode}{" "}
                                <span
                                    style={{
                                        fontFamily: "var(--font-mono)",
                                        fontSize: "0.8rem",
                                        color: "#4ade80",
                                    }}
                                >
                                    ({currentCode})
                                </span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleLeave}
                            className="btn btn-secondary"
                            style={{ fontSize: "0.8rem", padding: "6px 12px" }}
                        >
                            Leave class
                        </button>
                    </div>
                ) : null}

                <form onSubmit={handleJoin}>
                    <label
                        htmlFor="dsa-class-code-input"
                        style={{
                            display: "block",
                            fontSize: "0.85rem",
                            color: "var(--text-secondary)",
                            marginBottom: "var(--space-2)",
                        }}
                    >
                        Enter your teacher&apos;s class code
                    </label>
                    <div style={{ display: "flex", gap: "var(--space-2)" }}>
                        <input
                            id="dsa-class-code-input"
                            type="text"
                            value={codeInput}
                            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                            placeholder="DSA-4F2K"
                            autoFocus
                            style={{
                                flex: 1,
                                padding: "10px 12px",
                                borderRadius: "var(--radius-md)",
                                border: "1px solid var(--border-subtle)",
                                background: "rgba(15, 23, 42, 0.6)",
                                color: "var(--text-primary)",
                                fontFamily: "var(--font-mono)",
                                fontSize: "0.95rem",
                                letterSpacing: "0.05em",
                            }}
                        />
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={loading}
                            style={{ whiteSpace: "nowrap" }}
                        >
                            {loading ? "Checking..." : "Join"}
                        </button>
                    </div>
                </form>

                {error ? (
                    <p
                        style={{
                            margin: "var(--space-2) 0 0",
                            fontSize: "0.82rem",
                            color: "#f87171",
                        }}
                    >
                        {error}
                    </p>
                ) : null}

                <p
                    style={{
                        margin: "var(--space-4) 0 0",
                        fontSize: "0.78rem",
                        lineHeight: 1.5,
                        color: "var(--text-tertiary, #94a3b8)",
                        borderTop: "1px solid var(--border-subtle)",
                        paddingTop: "var(--space-3)",
                    }}
                >
                    Your teacher sees which problems you tried, errors and hints. Not your name or your full code.
                </p>
            </div>
        </div>
    );
}
