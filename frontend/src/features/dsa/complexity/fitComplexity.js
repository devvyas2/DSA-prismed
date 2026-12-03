const POLY_CANDIDATES = [
  { label: "O(1)", fn: () => 1, term: "1" },
  { label: "O(log n)", fn: (n) => Math.max(Math.log2(n), 0.5), term: "log2(n)" },
  { label: "O(n)", fn: (n) => n, term: "n" },
  { label: "O(n log n)", fn: (n) => n * Math.max(Math.log2(n), 0.5), term: "n log2(n)" },
  { label: "O(n^2)", fn: (n) => n * n, term: "n^2" },
  { label: "O(n^3)", fn: (n) => n * n * n, term: "n^3" },
];

function computeCV(values) {
  if (values.length === 0) return Infinity;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (mean <= 0) return Infinity;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance) / mean;
}

function fitExponential(points) {
  const valid = points.filter((p) => p.n > 0 && p.steps > 0);
  if (valid.length < 3) return { label: "exponential", score: Infinity, r2: 0, a: 0, b: 0 };

  const xs = valid.map((p) => p.n);
  const ys = valid.map((p) => Math.log(p.steps));
  const meanX = xs.reduce((s, v) => s + v, 0) / xs.length;
  const meanY = ys.reduce((s, v) => s + v, 0) / ys.length;

  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i += 1) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  if (den === 0) return { label: "exponential", score: Infinity, r2: 0, a: 0, b: 0 };

  const b = num / den;
  const a = meanY - b * meanX;

  let ssRes = 0;
  let ssTot = 0;
  for (let i = 0; i < xs.length; i += 1) {
    const pred = a + b * xs[i];
    ssRes += (ys[i] - pred) ** 2;
    ssTot += (ys[i] - meanY) ** 2;
  }
  const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;

  const ratios = valid.map((p) => p.steps / Math.exp(a + b * p.n));
  const score = computeCV(ratios);

  return { label: "exponential", score, r2, a, b };
}

export function fitComplexity(points = []) {
  const valid = points.filter((p) => Number.isFinite(p.n) && p.n > 0 && Number.isFinite(p.steps) && p.steps > 0);
  if (valid.length < 3) {
    return {
      label: "unclear",
      formulaText: "Need at least 3 data points",
      confidence: "medium",
      candidates: [],
    };
  }

  const candidates = POLY_CANDIDATES.map((c) => {
    const ratios = valid.map((p) => p.steps / c.fn(p.n));
    const meanRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    return {
      label: c.label,
      score: Number(computeCV(ratios).toFixed(4)),
      meanRatio,
      term: c.term,
    };
  });

  const expFit = fitExponential(valid);
  const expEligible = expFit.r2 > 0.99 && expFit.b > 0.3;
  candidates.push({
    label: "exponential",
    score: expEligible ? Number(expFit.score.toFixed(4)) : Infinity,
    meanRatio: Math.exp(expFit.a),
    term: `e^(${expFit.b.toFixed(2)}*n)`,
  });

  const sorted = [...candidates].sort((a, b) => a.score - b.score);
  const best = sorted[0];
  const runnerUp = sorted[1] || { score: Infinity };

  if (!Number.isFinite(best.score) || best.score > 0.35) {
    return {
      label: "unclear",
      formulaText: "No clean asymptotic fit (CV > 0.35)",
      confidence: "medium",
      candidates: sorted.map(({ label, score }) => ({ label, score })),
    };
  }

  const confidence = best.score < 0.1 && runnerUp.score >= best.score * 2 ? "high" : "medium";
  const coeff = best.meanRatio >= 10 ? Math.round(best.meanRatio) : best.meanRatio.toFixed(1);
  const formulaText = best.label === "O(1)" ? `~ ${coeff}` : `~ ${coeff} * ${best.term}`;

  return {
    label: best.label,
    formulaText,
    confidence,
    candidates: sorted.map(({ label, score }) => ({ label, score })),
  };
}
