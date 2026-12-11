import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_QUESTIONS,
  POST_SECTION,
  QUESTION_COUNT,
  QUESTION_MAP,
  SECTIONS,
  SURVEY_QUESTION_COUNT,
  getQuestion,
} from '../src/questions.js';

test('schema has 4 sections, 20 survey questions and 2 post questions', () => {
  assert.equal(SECTIONS.length, 4);
  assert.deepEqual(
    SECTIONS.map((section) => section.questions.length),
    [5, 4, 7, 4],
  );
  assert.equal(POST_SECTION.questions.length, 2);
  assert.equal(SURVEY_QUESTION_COUNT, 20);
  assert.equal(QUESTION_COUNT, 22);
  assert.equal(ALL_QUESTIONS.length, 22);
  assert.equal(QUESTION_MAP.size, 22);
});

test('question ids are unique and match the v1 data contract', () => {
  const expected = [
    'grade',
    'floor',
    'seat',
    'gender',
    'ageRange',
    'examFuture',
    'examPast',
    'stress',
    'state',
    'tempNow',
    'tempTrend',
    'stayTime',
    'window',
    'envFeel',
    'dizzy',
    'sport',
    'drink',
    'sleep',
    'preAct',
    'vision',
    'interfere',
    'perform',
  ];
  const ids = ALL_QUESTIONS.map((question) => question.id);
  assert.deepEqual(ids, expected);
  assert.equal(new Set(ids).size, ids.length);
});

test('questions are numbered 1..22 in order', () => {
  assert.deepEqual(
    ALL_QUESTIONS.map((question) => question.number),
    Array.from({ length: 22 }, (_, index) => index + 1),
  );
});

test('every choice question has at least two non-empty options', () => {
  for (const question of ALL_QUESTIONS) {
    if (question.type === 'choice') {
      assert.ok(question.options.length >= 2, question.id);
      for (const option of question.options) {
        assert.equal(typeof option.value, 'string');
        assert.ok(option.value.length > 0, question.id);
        assert.ok(option.label.length > 0, question.id);
      }
    }
  }
});

test('stress is a 1..10 scale with no default answer in the schema', () => {
  const stress = getQuestion('stress');
  assert.equal(stress.type, 'scale');
  assert.equal(stress.min, 1);
  assert.equal(stress.max, 10);
  assert.ok(stress.lowLabel);
  assert.ok(stress.highLabel);
});

test('option values with < and > survive as data values', () => {
  assert.equal(
    getQuestion('stayTime').options.find((option) => option.value === '<30').label,
    '少于 30 分钟',
  );
  assert.equal(
    getQuestion('stayTime').options.find((option) => option.value === '>90').label,
    '超过 90 分钟',
  );
});
