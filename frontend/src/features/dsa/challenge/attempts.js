import { flushEvents, generateUuid } from "../sync/syncEvents";

const ATTEMPTS_KEY = "dsa.attempts";
const PREDICTIONS_KEY = "dsa.predictions";
const STUDENT_ID_KEY = "dsa.studentId";

export function getStudentId() {
    if (typeof window === "undefined") return "anon";
    try {
        let id = window.localStorage.getItem(STUDENT_ID_KEY);
        if (!id) {
            id = "stu_" + Math.random().toString(36).slice(2, 10);
            window.localStorage.setItem(STUDENT_ID_KEY, id);
        }
        return id;
    } catch {
        return "anon";
    }
}

export function logAttempt({
    problemId,
    passed,
    failedTestIndex = null,
    errorType = null,
    errorLine = null,
    lineText = null,
    hintsUsed = 0,
}) {
    if (typeof window === "undefined") return null;
    const entry = {
        event_id: generateUuid(),
        synced: false,
        studentId: getStudentId(),
        problemId,
        passed: Boolean(passed),
        failedTestIndex,
        errorType,
        errorLine,
        lineText: lineText ? String(lineText).trim().slice(0, 80) : null,
        hintsUsed,
        ts: new Date().toISOString(),
    };
    try {
        const raw = window.localStorage.getItem(ATTEMPTS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        list.push(entry);
        window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage errors
    }
    void flushEvents();
    return entry;
}

export function updateLatestAttemptHints(problemId, hintsUsed) {
    if (typeof window === "undefined") return;
    try {
        const raw = window.localStorage.getItem(ATTEMPTS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        for (let i = list.length - 1; i >= 0; i--) {
            if (list[i].problemId === problemId) {
                list[i].hintsUsed = hintsUsed;
                // Generate a fresh event_id if already synced so updated hint count can sync,
                // or keep unsynced if not yet sent
                if (list[i].synced) {
                    list[i].event_id = generateUuid();
                    list[i].synced = false;
                }
                break;
            }
        }
        window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage errors
    }
    void flushEvents();
}

export function logPrediction({
    sampleId = null,
    problemId = null,
    total = 0,
    correct = 0,
    byType = {},
}) {
    if (typeof window === "undefined") return null;
    const entry = {
        event_id: generateUuid(),
        synced: false,
        studentId: getStudentId(),
        sampleId,
        problemId,
        total,
        correct,
        byType,
        ts: new Date().toISOString(),
    };
    try {
        const raw = window.localStorage.getItem(PREDICTIONS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        list.push(entry);
        window.localStorage.setItem(PREDICTIONS_KEY, JSON.stringify(list));
    } catch {
        // Ignore storage errors
    }
    void flushEvents();
    return entry;
}
