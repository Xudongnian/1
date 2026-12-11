/**
 * Builds the data contract sent to web3forms.
 *
 * `publicPayload()` is also what "复制结果 / 下载 JSON" exposes, so it must
 * never contain the access key. The 22 answer ids are copied from the schema,
 * which keeps the contract stable even if internal state grows.
 */
import { CONFIG } from './config.js';
import { ALL_QUESTIONS } from './questions.js';
import { summarize } from './stats.js';

export function publicPayload(state, { now = new Date() } = {}) {
  const records = Array.isArray(state?.reaction?.records)
    ? state.reaction.records.filter((value) => Number.isFinite(value))
    : [];
  const summary = summarize(records, {
    minValid: CONFIG.reaction.minValid,
    maxValid: CONFIG.reaction.maxValid,
  });

  const startedAt = state?.startedAt || null;
  const finishedAt = toIso(now);
  const finishedMs = toTime(now);

  return {
    schemaVersion: CONFIG.schemaVersion,
    pageVersion: CONFIG.version,
    sessionId: state?.sessionId || '',
    startedAt,
    finishedAt,
    durationMs:
      startedAt && Number.isFinite(finishedMs)
        ? Math.max(0, Math.round(finishedMs - toTime(startedAt)))
        : null,
    consent: Boolean(state?.consent),
    consentAt: state?.consentAt || null,

    ...normalizeAnswers(state?.answers),

    reactionList: records,
    reactionAvg: summary.avg,
    reactionMedian: summary.median,
    reactionSD: summary.sd,
    reactionBest: summary.best,
    reactionWorst: summary.worst,
    outlierFlags: summary.flags,
    reactionTimestamps: Array.isArray(state?.reaction?.timestamps)
      ? state.reaction.timestamps.slice()
      : [],
    falseStarts: Number(state?.reaction?.falseStarts) || 0,
    timeouts: Number(state?.reaction?.timeouts) || 0,
    cancelledRounds: Number(state?.reaction?.cancelled) || 0,
    practiceMs:
      Number.isFinite(state?.reaction?.practiceMs) ? state.reaction.practiceMs : null,
  };
}

export function withAccessKey(payload, config = CONFIG) {
  return {
    access_key: config.web3forms.accessKey,
    subject: buildSubject(payload, config),
    from_name: config.title,
    ...payload,
  };
}

export function buildSubject(payload, config = CONFIG) {
  const grade = payload?.grade || '未填年级';
  const session = String(payload?.sessionId || '').slice(0, 8);
  return `${config.title} v2 · ${grade}${session ? ` · ${session}` : ''}`;
}

export function toPrettyJson(payload) {
  return JSON.stringify(payload, null, 2);
}

function normalizeAnswers(answers = {}) {
  const result = {};
  for (const question of ALL_QUESTIONS) {
    const value = answers?.[question.id];
    if (value === undefined || value === null || String(value).trim() === '') {
      continue;
    }
    result[question.id] = question.id === 'stress' ? Number(value) : String(value);
  }
  return result;
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toTime(value) {
  if (value instanceof Date) return value.getTime();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? NaN : date.getTime();
}
