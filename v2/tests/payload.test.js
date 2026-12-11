import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_QUESTIONS } from '../src/questions.js';
import {
  buildSubject,
  publicPayload,
  toPrettyJson,
  withAccessKey,
} from '../src/payload.js';

function makeState() {
  const answers = {};
  for (const question of ALL_QUESTIONS) {
    answers[question.id] =
      question.type === 'scale' ? '7' : question.options[0].value;
  }
  return {
    sessionId: 'abcdef12-3456-7890-abcd-ef1234567890',
    startedAt: '2026-12-07T00:00:00.000Z',
    consent: true,
    consentAt: '2026-12-07T00:00:01.000Z',
    answers,
    reaction: {
      records: [300, 320, 310, 350, 330],
      timestamps: [
        '2026-12-07T00:01:00.000Z',
        '2026-12-07T00:01:10.000Z',
        '2026-12-07T00:01:20.000Z',
        '2026-12-07T00:01:30.000Z',
        '2026-12-07T00:01:40.000Z',
      ],
      falseStarts: 1,
      timeouts: 0,
      cancelled: 2,
      practiceMs: 280,
    },
  };
}

test('public payload contains all 22 answer fields and reaction stats', () => {
  const now = new Date('2026-12-07T00:05:00.000Z');
  const payload = publicPayload(makeState(), { now });

  assert.equal(payload.schemaVersion, 2);
  assert.equal(payload.sessionId, 'abcdef12-3456-7890-abcd-ef1234567890');
  assert.equal(payload.consent, true);
  assert.equal(payload.durationMs, 300000);
  assert.equal(payload.finishedAt, '2026-12-07T00:05:00.000Z');

  for (const question of ALL_QUESTIONS) {
    assert.ok(Object.hasOwn(payload, question.id), question.id);
  }
  assert.equal(
    Object.keys(payload).filter((key) =>
      ALL_QUESTIONS.some((question) => question.id === key),
    ).length,
    22,
  );

  assert.equal(payload.stress, 7);
  assert.equal(payload.grade, '初中');
  assert.deepEqual(payload.reactionList, [300, 320, 310, 350, 330]);
  assert.equal(payload.reactionAvg, 322);
  assert.equal(payload.reactionMedian, 320);
  assert.equal(payload.reactionSD, 17.2);
  assert.equal(payload.reactionBest, 300);
  assert.equal(payload.reactionWorst, 350);
  assert.deepEqual(payload.outlierFlags, [false, false, false, false, false]);
  assert.equal(payload.falseStarts, 1);
  assert.equal(payload.cancelledRounds, 2);
  assert.equal(payload.practiceMs, 280);
});

test('public payload never contains the web3forms access key', () => {
  const payload = publicPayload(makeState());
  assert.equal(Object.hasOwn(payload, 'access_key'), false);
  assert.equal(toPrettyJson(payload).includes('access_key'), false);
  assert.equal(toPrettyJson(payload).includes('7f631bbf'), false);
});

test('withAccessKey adds transport fields without mutating the public payload', () => {
  const payload = publicPayload(makeState());
  const transport = withAccessKey(payload, {
    title: '测试研究',
    web3forms: { accessKey: 'test-key' },
  });
  assert.equal(transport.access_key, 'test-key');
  assert.equal(transport.from_name, '测试研究');
  assert.match(transport.subject, /测试研究 v2 · 初中 · abcdef12/);
  assert.equal(Object.hasOwn(payload, 'access_key'), false);
});

test('empty reaction data yields null stats', () => {
  const state = makeState();
  state.reaction.records = [];
  state.reaction.timestamps = [];
  const payload = publicPayload(state);
  assert.deepEqual(payload.reactionList, []);
  assert.equal(payload.reactionAvg, null);
  assert.equal(payload.reactionMedian, null);
  assert.equal(payload.reactionSD, null);
  assert.deepEqual(payload.outlierFlags, []);
});

test('buildSubject falls back when grade is missing', () => {
  const subject = buildSubject({ sessionId: '1234567890' }, { title: '研究' });
  assert.match(subject, /未填年级/);
  assert.match(subject, /12345678/);
});
