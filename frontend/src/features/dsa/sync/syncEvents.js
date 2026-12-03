import apiClient from "../../../api/client";

const CLASS_CODE_KEY = "dsa.classCode";
const CLASS_NAME_KEY = "dsa.className";
const ATTEMPTS_KEY = "dsa.attempts";
const PREDICTIONS_KEY = "dsa.predictions";
const STUDENT_ID_KEY = "dsa.studentId";
const MAX_BATCH_SIZE = 50;

let inFlight = false;
let backoffMs = 0;
let nextRetryAt = 0;
let retryTimer = null;

export function generateUuid() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === "x" ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

function readJsonArray(key) {
    try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeJsonArray(key, list) {
    try {
        localStorage.setItem(key, JSON.stringify(list));
    } catch {
        // Ignore storage quota errors
    }
}

export function getClassCode() {
    try {
        return localStorage.getItem(CLASS_CODE_KEY) || "";
    } catch {
        return "";
    }
}

export function getClassName() {
    try {
        return localStorage.getItem(CLASS_NAME_KEY) || "";
    } catch {
        return "";
    }
}

export function setClassInfo(code, name = "") {
    try {
        const normalized = String(code || "").trim().toUpperCase();
        if (!normalized) return;
        localStorage.setItem(CLASS_CODE_KEY, normalized);
        localStorage.setItem(CLASS_NAME_KEY, name || normalized);
        backoffMs = 0;
        nextRetryAt = 0;
    } catch {
        // Ignore storage errors
    }
}

export function leaveClass() {
    try {
        localStorage.removeItem(CLASS_CODE_KEY);
        localStorage.removeItem(CLASS_NAME_KEY);
    } catch {
        // Ignore storage errors
    }
}

function getFallbackStudentId() {
    try {
        return localStorage.getItem(STUDENT_ID_KEY) || "anon";
    } catch {
        return "anon";
    }
}

function ensureIds(items, key) {
    let mutated = false;
    const updated = items.map((item) => {
        if (item && typeof item === "object" && !item.event_id) {
            mutated = true;
            return { ...item, event_id: generateUuid(), synced: item.synced === true };
        }
        return item;
    });
    if (mutated) {
        writeJsonArray(key, updated);
    }
    return updated;
}

function toAttemptEvent(item, fallbackStudentId) {
    return {
        eventId: item.event_id,
        studentId: item.studentId || fallbackStudentId,
        kind: "attempt",
        problemId: item.problemId || "unknown",
        passed: typeof item.passed === "boolean" ? item.passed : null,
        failedTestIndex:
            typeof item.failedTestIndex === "number" ? item.failedTestIndex : null,
        errorType: item.errorType || null,
        errorLine: typeof item.errorLine === "number" ? item.errorLine : null,
        lineText: item.lineText ? String(item.lineText).slice(0, 80) : null,
        hintsUsed: typeof item.hintsUsed === "number" ? item.hintsUsed : 0,
        ts: item.ts || new Date().toISOString(),
    };
}

function toPredictionEvent(item, fallbackStudentId) {
    const byType = item.byType || {};
    const val = byType.value || {};
    const branch = byType.branch || {};
    return {
        eventId: item.event_id,
        studentId: item.studentId || fallbackStudentId,
        kind: "prediction",
        problemId: item.problemId || item.sampleId || "unknown",
        predictTotal: typeof item.total === "number" ? item.total : 0,
        predictCorrect: typeof item.correct === "number" ? item.correct : 0,
        predictValueTotal: typeof val.total === "number" ? val.total : 0,
        predictValueCorrect: typeof val.correct === "number" ? val.correct : 0,
        predictBranchTotal: typeof branch.total === "number" ? branch.total : 0,
        predictBranchCorrect: typeof branch.correct === "number" ? branch.correct : 0,
        ts: item.ts || new Date().toISOString(),
    };
}

function markSynced(key, syncedIds) {
    const items = readJsonArray(key);
    let changed = false;
    const next = items.map((item) => {
        if (item && syncedIds.has(item.event_id) && item.synced !== true) {
            changed = true;
            return { ...item, synced: true };
        }
        return item;
    });
    if (changed) {
        writeJsonArray(key, next);
    }
}

export async function flushEvents({ force = false } = {}) {
    const classCode = getClassCode();
    if (!classCode) return { synced: 0 };
    if (inFlight) return { synced: 0 };

    const now = Date.now();
    if (!force && now < nextRetryAt) {
        return { synced: 0 };
    }

    const attempts = ensureIds(readJsonArray(ATTEMPTS_KEY), ATTEMPTS_KEY);
    const predictions = ensureIds(readJsonArray(PREDICTIONS_KEY), PREDICTIONS_KEY);
    const fallbackStudentId = getFallbackStudentId();

    const unsyncedAttempts = attempts
        .filter((a) => a && a.synced !== true && a.event_id)
        .map((a) => toAttemptEvent(a, fallbackStudentId));
    const unsyncedPredictions = predictions
        .filter((p) => p && p.synced !== true && p.event_id)
        .map((p) => toPredictionEvent(p, fallbackStudentId));

    const queue = [...unsyncedAttempts, ...unsyncedPredictions];
    if (queue.length === 0) return { synced: 0 };

    const batch = queue.slice(0, MAX_BATCH_SIZE);
    const sentIds = new Set(batch.map((e) => e.eventId));

    inFlight = true;
    try {
        await apiClient.post("/api/v1/dsa/events", {
            classCode,
            events: batch,
        });
        markSynced(ATTEMPTS_KEY, sentIds);
        markSynced(PREDICTIONS_KEY, sentIds);
        backoffMs = 0;
        nextRetryAt = 0;
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
        // If more events remain, flush next batch asynchronously
        if (queue.length > MAX_BATCH_SIZE) {
            setTimeout(() => {
                void flushEvents({ force: true });
            }, 250);
        }
        return { synced: batch.length };
    } catch {
        backoffMs = backoffMs ? Math.min(60000, backoffMs * 2) : 2000;
        nextRetryAt = Date.now() + backoffMs;
        if (!retryTimer) {
            retryTimer = setTimeout(() => {
                retryTimer = null;
                void flushEvents();
            }, backoffMs);
        }
        return { synced: 0, error: true };
    } finally {
        inFlight = false;
    }
}

export function startAutoSync() {
    void flushEvents();

    const onFocus = () => {
        void flushEvents();
    };
    window.addEventListener("focus", onFocus);

    const intervalId = setInterval(() => {
        void flushEvents();
    }, 30000);

    return () => {
        window.removeEventListener("focus", onFocus);
        clearInterval(intervalId);
        if (retryTimer) {
            clearTimeout(retryTimer);
            retryTimer = null;
        }
    };
}
