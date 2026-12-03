const ATTEMPTS_KEY = "dsa.attempts";
const PREDICTIONS_KEY = "dsa.predictions";
const STUDENT_ID_KEY = "dsa.studentId";

export function getStudentId() {
  if (typeof window === "undefined") return "anon";
  let id = window.localStorage.getItem(STUDENT_ID_KEY);
  if (!id) {
    id = `stu-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(STUDENT_ID_KEY, id);
  }
  return id;
}

export function logAttempt({
  problemId,
  passed,
  failedTestIndex = null,
  errorType = null,
  errorLine = null,
  hintsUsed = 0,
}) {
  if (typeof window === "undefined") return null;

  const event = {
    studentId: getStudentId(),
    problemId,
    passed: Boolean(passed),
    failedTestIndex,
    errorType,
    errorLine,
    hintsUsed,
    ts: Date.now(),
  };

  try {
    const raw = window.localStorage.getItem(ATTEMPTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push(event);
    window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }

  return event;
}

export function updateLatestAttemptHints(problemId, hintsUsed) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(ATTEMPTS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (list[i].problemId === problemId) {
        list[i].hintsUsed = hintsUsed;
        break;
      }
    }
    window.localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function logPrediction({
  sampleId = null,
  problemId = null,
  total = 0,
  correct = 0,
  byType = {},
}) {
  if (typeof window === "undefined") return null;

  const event = {
    studentId: getStudentId(),
    sampleId,
    problemId,
    total,
    correct,
    byType,
    ts: Date.now(),
  };

  try {
    const raw = window.localStorage.getItem(PREDICTIONS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push(event);
    window.localStorage.setItem(PREDICTIONS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }

  return event;
}
