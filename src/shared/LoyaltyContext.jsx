import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import confetti from "canvas-confetti";
import { fetchLoyaltyStatus, logLoyaltyAction } from "../api/progress";
import { isAudioEnabled, setAudioEnabled, playSparkSound, playSuccessSound } from "./audio";

const LoyaltyContext = createContext(null);

export function LoyaltyProvider({ children }) {
  const [loyalty, setLoyalty] = useState({
    sparks: 50,
    streak: 1,
    longestStreak: 1,
    tier: {
      rankIndex: 1,
      title: "Apprentice Drafter",
      badge: "📐",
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
            showToast(`🎉 Promoted to ${res.newTier}!`);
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
              padding: "10px 18px",
              background: "rgba(15, 23, 42, 0.92)",
              borderColor: "rgba(245, 158, 11, 0.4)",
              boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.7), 0 0 20px rgba(245, 158, 11, 0.25)",
              color: "#F8FAFC",
              fontSize: "14px",
              fontWeight: 600,
              animation: "pulseGlow 2s ease-out",
            }}
          >
            {t.sparks && (
              <span
                style={{
                  background: "linear-gradient(135deg, #F59E0B, #EF4444)",
                  color: "#FFF",
                  padding: "2px 8px",
                  borderRadius: "999px",
                  fontSize: "12px",
                  fontFamily: "var(--font-mono)",
                }}
              >
                +{t.sparks} ⚡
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

