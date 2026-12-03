import { useState } from "react";
import { Link } from "react-router-dom";
import HeaderBar from "../../../shared/HeaderBar";
import apiClient from "../../../api/client";
import { IconCheck, IconLayers } from "../../../shared/Icons";

export default function DsaTeacherCreatePage() {
    const [name, setName] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [created, setCreated] = useState(null);
    const [copiedLink, setCopiedLink] = useState(false);
    const [copiedCode, setCopiedCode] = useState(false);

    const handleCreate = async (e) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) {
            setError("Please enter a class name (e.g. CS201 - Data Structures).");
            return;
        }
        setLoading(true);
        setError("");
        try {
            const res = await apiClient.post("/api/v1/dsa/classes", { name: trimmed });
            setCreated(res.data);
            setCopiedLink(false);
            setCopiedCode(false);
        } catch (err) {
            const msg =
                err?.response?.data?.detail ||
                "Could not create class. Please try again.";
            setError(typeof msg === "string" ? msg : "Could not create class.");
        } finally {
            setLoading(false);
        }
    };

    const relativeDashboardPath = created
        ? `/dsa/teacher/${encodeURIComponent(created.code)}?key=${encodeURIComponent(
              created.teacherKey
          )}`
        : "";
    const fullDashboardUrl =
        created && typeof window !== "undefined"
            ? `${window.location.origin}${relativeDashboardPath}`
            : relativeDashboardPath;

    const copyText = async (text, setter) => {
        try {
            await navigator.clipboard.writeText(text);
            setter(true);
            setTimeout(() => setter(false), 2000);
        } catch {
            // Fallback: ignore if clipboard blocked
        }
    };

    return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
            <HeaderBar />

            <main
                className="page-enter"
                style={{
                    maxWidth: "720px",
                    margin: "0 auto",
                    padding: "var(--space-6) var(--space-4)",
                    width: "100%",
                    flex: 1,
                }}
            >
                <div style={{ marginBottom: "var(--space-4)" }}>
                    <Link
                        to="/dsa"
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
                        Back to DSA Lab
                    </Link>
                </div>

                <div
                    className="glass-panel"
                    style={{
                        padding: "var(--space-6)",
                        borderRadius: "var(--radius-xl)",
                        border: "1px solid var(--border-subtle)",
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            color: "var(--accent)",
                            fontSize: "12px",
                            fontWeight: 600,
                            textTransform: "uppercase",
                            letterSpacing: "0.06em",
                            marginBottom: "var(--space-2)",
                        }}
                    >
                        <IconLayers size={16} />
                        Teacher View
                    </div>

                    <h1
                        style={{
                            fontSize: "clamp(22px, 3vw, 28px)",
                            fontWeight: 700,
                            color: "var(--text)",
                            margin: "0 0 var(--space-2)",
                        }}
                    >
                        Create a Class Dashboard
                    </h1>
                    <p
                        style={{
                            fontSize: "14px",
                            color: "var(--text-muted)",
                            margin: "0 0 var(--space-5)",
                            lineHeight: 1.55,
                        }}
                    >
                        Generate a short class code for your students and a private dashboard link to
                        see where the class gets stuck, without collecting student names or full code.
                    </p>

                    {!created ? (
                        <form onSubmit={handleCreate}>
                            <label
                                htmlFor="teacher-class-name"
                                style={{
                                    display: "block",
                                    fontSize: "13px",
                                    fontWeight: 600,
                                    color: "var(--text-secondary)",
                                    marginBottom: "var(--space-2)",
                                }}
                            >
                                Class Name
                            </label>
                            <div
                                style={{
                                    display: "flex",
                                    gap: "var(--space-2)",
                                    flexWrap: "wrap",
                                }}
                            >
                                <input
                                    id="teacher-class-name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g. CS201 - Data Structures"
                                    maxLength={80}
                                    style={{
                                        flex: "1 1 240px",
                                        padding: "10px 14px",
                                        borderRadius: "var(--radius-md)",
                                        border: "1px solid var(--border-subtle)",
                                        background: "rgba(15, 23, 42, 0.6)",
                                        color: "var(--text-primary)",
                                        fontSize: "14px",
                                    }}
                                />
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={loading}
                                    style={{ whiteSpace: "nowrap" }}
                                >
                                    {loading ? "Creating..." : "Create Class"}
                                </button>
                            </div>
                            {error ? (
                                <p
                                    style={{
                                        margin: "var(--space-2) 0 0",
                                        fontSize: "13px",
                                        color: "#f87171",
                                    }}
                                >
                                    {error}
                                </p>
                            ) : null}
                        </form>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                            <div
                                style={{
                                    padding: "var(--space-4)",
                                    borderRadius: "var(--radius-lg)",
                                    background: "rgba(34, 197, 94, 0.08)",
                                    border: "1px solid rgba(34, 197, 94, 0.3)",
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: "12px",
                                        color: "var(--text-secondary)",
                                        marginBottom: "4px",
                                    }}
                                >
                                    Student Class Code ({created.name})
                                </div>
                                <div
                                    style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: "var(--space-3)",
                                        flexWrap: "wrap",
                                    }}
                                >
                                    <span
                                        style={{
                                            fontFamily: "var(--font-mono)",
                                            fontSize: "24px",
                                            fontWeight: 700,
                                            letterSpacing: "0.08em",
                                            color: "#4ade80",
                                        }}
                                    >
                                        {created.code}
                                    </span>
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => copyText(created.code, setCopiedCode)}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "6px",
                                            fontSize: "13px",
                                        }}
                                    >
                                        {copiedCode ? <IconCheck size={14} /> : null}
                                        {copiedCode ? "Copied code" : "Copy code"}
                                    </button>
                                </div>
                            </div>

                            <div
                                style={{
                                    padding: "var(--space-4)",
                                    borderRadius: "var(--radius-lg)",
                                    background: "rgba(245, 158, 11, 0.08)",
                                    border: "1px solid rgba(245, 158, 11, 0.35)",
                                }}
                            >
                                <div
                                    style={{
                                        fontSize: "13px",
                                        fontWeight: 600,
                                        color: "#fbbf24",
                                        marginBottom: "var(--space-2)",
                                    }}
                                >
                                    Save this link now. The key is shown only once.
                                </div>
                                <div
                                    style={{
                                        fontFamily: "var(--font-mono)",
                                        fontSize: "12px",
                                        color: "var(--text-primary)",
                                        background: "rgba(15, 23, 42, 0.7)",
                                        padding: "10px 12px",
                                        borderRadius: "var(--radius-md)",
                                        wordBreak: "break-all",
                                        marginBottom: "var(--space-3)",
                                        border: "1px solid var(--border-subtle)",
                                    }}
                                >
                                    {fullDashboardUrl}
                                </div>

                                <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={() => copyText(fullDashboardUrl, setCopiedLink)}
                                        style={{
                                            display: "inline-flex",
                                            alignItems: "center",
                                            gap: "6px",
                                        }}
                                    >
                                        {copiedLink ? <IconCheck size={15} /> : null}
                                        {copiedLink ? "Copied" : "Copy"}
                                    </button>
                                    <Link
                                        to={relativeDashboardPath}
                                        className="btn btn-secondary"
                                        style={{ textDecoration: "none" }}
                                    >
                                        Open Dashboard
                                    </Link>
                                </div>
                            </div>

                            <div>
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => {
                                        setCreated(null);
                                        setName("");
                                    }}
                                    style={{ fontSize: "13px" }}
                                >
                                    Create another class
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
