import apiClient from "./client";

export async function recordQuizAttempt(topicId, score, total) {
    const res = await apiClient.post("/api/v1/progress/attempts", {
        topicId,
        score,
        total,
    });
    return res.data;
}

export async function fetchProgressSummary() {
    const res = await apiClient.get("/api/v1/progress/summary");
    return res.data;
}

export async function fetchLoyaltyStatus() {
    const res = await apiClient.get("/api/v1/progress/loyalty");
    return res.data;
}

export async function logLoyaltyAction(action, details = "", sparks = null) {
    const res = await apiClient.post("/api/v1/progress/loyalty/action", {
        action,
        details,
        sparks,
    });
    return res.data;
}

export async function unlockWorkbenchPerk(perkId, cost) {
    const res = await apiClient.post("/api/v1/progress/loyalty/unlock-perk", {
        perkId,
        cost,
    });
    return res.data;
}
