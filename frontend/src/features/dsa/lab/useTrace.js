import { useState, useEffect, useCallback, useMemo } from "react";
import { runTrace } from "../tracer/runTrace";

function deriveStack(steps, index) {
  if (!steps.length || index < 0) return [];
  const limit = Math.min(index, steps.length - 1);
  const currentStep = steps[limit];

  // If currently on an error step, unwind returns fired after the crash;
  // derive the stack as of the last executed call/line step before the error.
  let effectiveLimit = limit;
  if (currentStep?.event === "error") {
    for (let j = limit - 1; j >= 0; j -= 1) {
      if (steps[j].event === "line" || steps[j].event === "call") {
        effectiveLimit = j;
        break;
      }
    }
  }

  const frames = [];
  for (let i = 0; i <= effectiveLimit; i += 1) {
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
      if (i < effectiveLimit) {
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

  if (currentStep?.event === "error" && frames.length > 0) {
    frames[frames.length - 1] = {
      ...frames[frames.length - 1],
      line: currentStep.line || frames[frames.length - 1].line,
      vars: currentStep.vars || frames[frames.length - 1].vars,
      errored: true,
    };
  }
  return frames;
}

export function useTrace({ maxIndex = null } = {}) {
  const [steps, setSteps] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(450); // ms per step
  const [loading, setLoading] = useState(false);
  const [runError, setRunError] = useState(null);

  const current = steps[index] || null;
  const previous = index > 0 ? steps[index - 1] : null;
  const stack = useMemo(() => deriveStack(steps, index), [steps, index]);

  const effectiveMax = steps.length === 0
    ? 0
    : maxIndex !== null && maxIndex !== undefined
    ? Math.max(0, Math.min(maxIndex, steps.length - 1))
    : steps.length - 1;

  const seek = useCallback(
    (targetIdx) => {
      setPlaying(false);
      setIndex(() => {
        if (steps.length === 0) return 0;
        return Math.max(0, Math.min(targetIdx, effectiveMax));
      });
    },
    [steps.length, effectiveMax]
  );

  const next = useCallback(() => {
    setPlaying(false);
    setIndex((prev) => (steps.length === 0 ? 0 : Math.min(prev + 1, effectiveMax)));
  }, [steps.length, effectiveMax]);

  const prev = useCallback(() => {
    setPlaying(false);
    setIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  const togglePlay = useCallback(() => {
    if (steps.length <= 1) return;
    if (index >= effectiveMax && maxIndex !== null && maxIndex !== undefined && effectiveMax < steps.length - 1) {
      return;
    }
    setPlaying((p) => {
      if (!p && index >= steps.length - 1) {
        setIndex(0);
      }
      return !p;
    });
  }, [steps.length, index, effectiveMax, maxIndex]);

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

  const loadTrace = useCallback((precomputedSteps, initialIndex = 0) => {
    const list = Array.isArray(precomputedSteps) ? precomputedSteps : [];
    setPlaying(false);
    setRunError(null);
    setSteps(list);
    setIndex(list.length === 0 ? 0 : Math.max(0, Math.min(initialIndex, list.length - 1)));
  }, []);

  // Playback loop: pause at effectiveMax (for Predict mode), or jump to error at end
  useEffect(() => {
    if (!playing || steps.length === 0) return undefined;

    if (index >= effectiveMax) {
      setPlaying(false);
      if (effectiveMax >= steps.length - 1) {
        const errIdx = steps.findIndex((s) => s.event === "error");
        if (errIdx !== -1 && errIdx !== index) {
          setIndex(errIdx);
        }
      }
      return undefined;
    }

    const timer = setTimeout(() => {
      setIndex((prevIdx) => {
        const nextIdx = prevIdx + 1;
        if (nextIdx >= effectiveMax) {
          setPlaying(false);
          if (effectiveMax >= steps.length - 1) {
            const errIdx = steps.findIndex((s) => s.event === "error");
            return errIdx !== -1 ? errIdx : steps.length - 1;
          }
          return effectiveMax;
        }
        return nextIdx;
      });
    }, speed);

    return () => clearTimeout(timer);
  }, [playing, index, steps, speed, effectiveMax]);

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
    loadTrace,
  };
}
