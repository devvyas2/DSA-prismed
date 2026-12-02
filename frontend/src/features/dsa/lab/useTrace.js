import { useState, useEffect, useCallback, useMemo } from "react";
import { runTrace } from "../tracer/runTrace";

function deriveStack(steps, index) {
  if (!steps.length || index < 0) return [];
  const frames = [];
  const limit = Math.min(index, steps.length - 1);

  for (let i = 0; i <= limit; i += 1) {
    const s = steps[i];
    if (s.event === "call") {
      frames.push({
        func: s.func,
        depth: s.depth,
        line: s.line,
        vars: s.vars || {},
      });
    } else if (s.event === "line" && frames.length > 0) {
      const top = frames[frames.length - 1];
      top.line = s.line;
      top.vars = s.vars || {};
    } else if (s.event === "return" && frames.length > 0) {
      if (i < limit) {
        frames.pop();
      } else {
        frames[frames.length - 1] = {
          ...frames[frames.length - 1],
          ret: s.ret,
          returning: true,
        };
      }
    }
  }
  return frames;
}

export function useTrace() {
  const [steps, setSteps] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(450); // ms per step
  const [loading, setLoading] = useState(false);
  const [runError, setRunError] = useState(null);

  const current = steps[index] || null;
  const previous = index > 0 ? steps[index - 1] : null;
  const stack = useMemo(() => deriveStack(steps, index), [steps, index]);

  const seek = useCallback(
    (targetIdx) => {
      setPlaying(false);
      setIndex(() => {
        if (steps.length === 0) return 0;
        return Math.max(0, Math.min(targetIdx, steps.length - 1));
      });
    },
    [steps.length]
  );

  const next = useCallback(() => {
    setPlaying(false);
    setIndex((prev) => (steps.length === 0 ? 0 : Math.min(prev + 1, steps.length - 1)));
  }, [steps.length]);

  const prev = useCallback(() => {
    setPlaying(false);
    setIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  const togglePlay = useCallback(() => {
    if (steps.length <= 1) return;
    setPlaying((p) => {
      if (!p && index >= steps.length - 1) {
        setIndex(0);
      }
      return !p;
    });
  }, [steps.length, index]);

  const run = useCallback(async (codeString) => {
    setLoading(true);
    setPlaying(false);
    setRunError(null);
    try {
      const result = await runTrace(codeString);
      setSteps(result);
      setIndex(0);
      return result;
    } catch (err) {
      setRunError(err?.message || "Could not run Python tracer.");
      setSteps([]);
      setIndex(0);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setPlaying(false);
    setSteps([]);
    setIndex(0);
    setRunError(null);
  }, []);

  // Playback loop: if trace has an error step, jump to it when playback ends
  useEffect(() => {
    if (!playing || steps.length === 0) return undefined;

    if (index >= steps.length - 1) {
      setPlaying(false);
      const errIdx = steps.findIndex((s) => s.event === "error");
      if (errIdx !== -1 && errIdx !== index) {
        setIndex(errIdx);
      }
      return undefined;
    }

    const timer = setTimeout(() => {
      setIndex((prevIdx) => {
        const nextIdx = prevIdx + 1;
        if (nextIdx >= steps.length - 1) {
          setPlaying(false);
          const errIdx = steps.findIndex((s) => s.event === "error");
          return errIdx !== -1 ? errIdx : steps.length - 1;
        }
        return nextIdx;
      });
    }, speed);

    return () => clearTimeout(timer);
  }, [playing, index, steps, speed]);

  return {
    steps,
    index,
    playing,
    speed,
    current,
    previous,
    stack,
    loading,
    runError,
    run,
    next,
    prev,
    seek,
    togglePlay,
    setPlaying,
    setSpeed,
    reset,
  };
}
