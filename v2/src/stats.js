/**
 * Small statistics helpers for the 5 reaction trials.
 * Pure functions only — used by the page and by node:test.
 */

export function mean(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle];
  return (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Population standard deviation (divides by n), which is what we want for the 5 trials. */
export function stdDev(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const avg = mean(values);
  const variance =
    values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function round(value, decimals = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Summarize the reaction trials.
 * `flags` is aligned with the original list: true means "outside the expected window".
 */
export function summarize(values, { minValid = 100, maxValid = 1500 } = {}) {
  const list = Array.isArray(values) ? values.filter((v) => Number.isFinite(v)) : [];
  if (list.length === 0) {
    return {
      count: 0,
      avg: null,
      median: null,
      sd: null,
      best: null,
      worst: null,
      flags: [],
    };
  }
  return {
    count: list.length,
    avg: round(mean(list), 2),
    median: round(median(list), 2),
    sd: round(stdDev(list), 2),
    best: Math.min(...list),
    worst: Math.max(...list),
    flags: list.map((value) => value < minValid || value > maxValid),
  };
}

export function displayMs(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return String(Math.round(value));
}
