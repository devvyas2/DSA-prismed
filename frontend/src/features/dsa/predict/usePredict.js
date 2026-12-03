import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { generateQuestions } from "./generateQuestions";
import { logPrediction } from "../challenge/attempts";

const AWARDED_KEY = "dsa.predictAwarded";
const MAX_RUN_XP = 30;
const XP_PER_CORRECT = 5;

function getAwardedSet() {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(AWARDED_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function markAwarded(key) {
  if (typeof window === "undefined") return;
  try {
    const set = getAwardedSet();
    set.add(key);
    window.localStorage.setItem(AWARDED_KEY, JSON.stringify(Array.from(set)));
  } catch {
    // ignore
  }
}

export function usePredict({
  steps = [],
  sourceCode = "",
  sampleId = "custom",
  currentIndex = 0,
  onAwardXp = null,
}) {
  const [enabled, setEnabled] = useState(false);
  const [level, setLevel] = useState("few");
  const [results, setResults] = useState({}); // questionId -> { chosen, correct, skipped }
  const [streak, setStreak] = useState(0);
  const [longestStreak, setLongestStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [runXp, setRunXp] = useState(0);
  const [revealedId, setRevealedId] = useState(null);
  const loggedRunRef = useRef(false);

  const questions = useMemo(() => {
    if (!enabled || !steps || steps.length < 2) return [];
    return generateQuestions(steps, sourceCode, { level });
  }, [enabled, steps, sourceCode, level]);

  // Reset run state whenever steps or level changes
  useEffect(() => {
    setResults({});
    setStreak(0);
    setLongestStreak(0);
    setScore(0);
    setRunXp(0);
    setRevealedId(null);
    loggedRunRef.current = false;
  }, [steps, level, enabled]);

  // Next unanswered question
  const nextUnanswered = useMemo(
    () => questions.find((q) => !Object.prototype.hasOwnProperty.call(results, q.id)) || null,
    [questions, results]
  );

  // Max allowed index in useTrace (blocks seeking past next unanswered question)
  const maxIndex = useMemo(() => {
    if (!enabled || !nextUnanswered) return null;
    return nextUnanswered.atIndex;
  }, [enabled, nextUnanswered]);

  // Active pending question if trace has reached its atIndex
  const pending = useMemo(() => {
    if (!enabled || !nextUnanswered) return null;
    if (currentIndex >= nextUnanswered.atIndex) return nextUnanswered;
    return null;
  }, [enabled, nextUnanswered, currentIndex]);

  const revealedQuestion = useMemo(() => {
    if (!enabled || !revealedId) return null;
    return questions.find((q) => q.id === revealedId) || null;
  }, [enabled, revealedId, questions]);

  const answeredCount = Object.keys(results).length;
  const allDone = enabled && questions.length > 0 && answeredCount === questions.length && !revealedId;

  // Compute summary by type
  const summary = useMemo(() => {
    const byType = {
      value: { total: 0, correct: 0 },
      branch: { total: 0, correct: 0 },
    };
    for (const q of questions) {
      const r = results[q.id];
      if (!byType[q.type]) byType[q.type] = { total: 0, correct: 0 };
      byType[q.type].total += 1;
      if (r?.correct) byType[q.type].correct += 1;
    }
    const total = questions.length;
    const accuracy = total > 0 ? Math.round((score / total) * 100) : 0;
    return { total, score, accuracy, longestStreak, byType };
  }, [questions, results, score, longestStreak]);

  // Log prediction summary once when run completes
  useEffect(() => {
    if (allDone && !loggedRunRef.current && questions.length > 0) {
      loggedRunRef.current = true;
      logPrediction({
        sampleId,
        total: summary.total,
        correct: summary.score,
        byType: summary.byType,
      });
    }
  }, [allDone, questions.length, sampleId, summary]);

  const answer = useCallback(
    (optionIndex, onStepAfterAnswer) => {
      if (!pending) return;
      const isCorrect = optionIndex === pending.answerIndex;
      let earned = 0;

      setResults((prev) => ({
        ...prev,
        [pending.id]: { chosen: optionIndex, correct: isCorrect, skipped: false },
      }));

      if (isCorrect) {
        setScore((s) => s + 1);
        setStreak((st) => {
          const nextSt = st + 1;
          setLongestStreak((ls) => Math.max(ls, nextSt));
          return nextSt;
        });

        const awardKey = `${sampleId}:${pending.id}`;
        const awarded = getAwardedSet();
        if (!awarded.has(awardKey) && runXp < MAX_RUN_XP) {
          earned = Math.min(XP_PER_CORRECT, MAX_RUN_XP - runXp);
          markAwarded(awardKey);
          setRunXp((x) => x + earned);
          onAwardXp?.(earned, awardKey);
        }
      } else {
        setStreak(0);
      }

      setRevealedId(pending.id);
      if (typeof onStepAfterAnswer === "function") {
        onStepAfterAnswer(Math.min(pending.atIndex + 1, Math.max(0, steps.length - 1)));
      }
    },
    [pending, sampleId, runXp, onAwardXp, steps.length]
  );

  const skip = useCallback(
    (onStepAfterSkip) => {
      if (!pending) return;
      const targetIdx = Math.min(pending.atIndex + 1, Math.max(0, steps.length - 1));
      setResults((prev) => ({
        ...prev,
        [pending.id]: { chosen: null, correct: false, skipped: true },
      }));
      setStreak(0);
      setRevealedId(null);
      onStepAfterSkip?.(targetIdx);
    },
    [pending, steps.length]
  );

  const continueRun = useCallback((onResume) => {
    setRevealedId(null);
    onResume?.();
  }, []);

  const replayMissed = useCallback(
    (onSeek) => {
      const missed = questions.filter((q) => !results[q.id]?.correct);
      if (missed.length === 0) return;
      setResults((prev) => {
        const next = { ...prev };
        for (const m of missed) {
          delete next[m.id];
        }
        return next;
      });
      setStreak(0);
      setRevealedId(null);
      loggedRunRef.current = false;
      onSeek?.(missed[0].atIndex);
    },
    [questions, results]
  );

  const resetPredict = useCallback(() => {
    setResults({});
    setStreak(0);
    setLongestStreak(0);
    setScore(0);
    setRunXp(0);
    setRevealedId(null);
    loggedRunRef.current = false;
  }, []);

  return {
    enabled,
    setEnabled,
    level,
    setLevel,
    questions,
    pending,
    revealedQuestion,
    results,
    streak,
    longestStreak,
    score,
    runXp,
    maxIndex,
    answeredCount,
    allDone,
    summary,
    answer,
    skip,
    continueRun,
    replayMissed,
    resetPredict,
  };
}
