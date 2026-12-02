import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import confetti from "canvas-confetti";
import { fetchLoyaltyStatus, logLoyaltyAction } from "../api/progress";
import { isAudioEnabled, setAudioEnabled, playSparkSound, playSuccessSound } from "./audio";
import { IconZap } from "./Icons";

const LoyaltyContext = createContext(null);

export function LoyaltyProvider({ children }) {
  const [loyalty, setLoyalty] = useState({
    sparks: 50,
    streak: 1,
    longestStreak: 1,
    tier: {
      rankIndex: 1,
      title: "Apprentice Drafter",
      badge: "",
      minSparks: 0,
      nextSparks: 150,
      progressPercent: 33.3,
    },
    dailyTargetCompleted: false,
    badges: [],
    unlockedPerks: ["studio_cleanroom"],
  });

  const [toasts, setToasts] = useState([]);
  const [soundOn, setSoundOn] = useState(true);

  const loadLoyalty = useCallback(async () => {
    try {
      const data = await fetchLoyaltyStatus();
      if (data) {
        setLoyalty(data);
      }
    } catch (err) {
      console.warn("Failed to load loyalty status:", err);
    }
  }, []);

  useEffect(() => {
    setSoundOn(isAudioEnabled());
    loadLoyalty();
  }, [loadLoyalty]);

  const showToast = useCallback((message, sparks = null) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, sparks }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const triggerReward = useCallback(
    async (action, details = "", sparks = null) => {
      try {
        playSparkSound();
        const res = await logLoyaltyAction(action, details, sparks);
        if (res && res.success) {
          showToast(res.message, res.sparksEarned);

          if (res.newTier) {
            playSuccessSound();
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 },
              colors: ["#38BDF8", "#F59E0B", "#10B981", "#8B5CF6"],
            });
            showToast(`Promoted to ${res.newTier}!`);
          }

          loadLoyalty();
        }
      } catch (err) {
        console.warn("Could not log loyalty action:", err);
      }
    },
    [showToast, loadLoyalty]
  );

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      setAudioEnabled(next);
      return next;
    });
  }, []);

  return (
    <LoyaltyContext.Provider
      value={{
        loyalty,
        refreshLoyalty: loadLoyalty,
        triggerReward,
        showToast,
        soundOn,
        toggleSound,
      }}
    >
      {children}

      {/* Floating Spark Toasts */}
      <div
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 9999,
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          pointerEvents: "none",
        }}
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="glass-card"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "10px 16px",
              background: "var(--surface-1)",
              borderColor: "rgba(245, 158, 11, 0.35)",
              boxShadow: "var(--shadow-md)",
              color: "var(--text)",
              fontSize: "14px",
              fontWeight: 600,
            }}
          >
            {t.sparks && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  background: "var(--accent)",
                  color: "#090d14",
                  padding: "2px 8px",
                  borderRadius: "var(--radius-pill)",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              >
                +{t.sparks} <IconZap size={12} />
              </span>
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </LoyaltyContext.Provider>
  );
}

export function useLoyalty() {
  const ctx = useContext(LoyaltyContext);
  if (!ctx) {
    throw new Error("useLoyalty must be used within a LoyaltyProvider");
  }
  return ctx;
}

