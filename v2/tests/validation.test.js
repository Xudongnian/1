import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_QUESTIONS,
  POST_SECTION,
  SECTIONS,
  getQuestion,
} from '../src/questions.js';
import {
  allComplete,
  allMissing,
  answerLabel,
  answeredCount,
  isAnswered,
  missingInSection,
  postComplete,
  postMissing,
  sectionAnsweredCount,
  surveyComplete,
  surveyMissing,
} from '../src/validation.js';

function fill(questions) {
  const answers = {};
  for (const question of questions) {
    answers[question.id] =
      question.type === 'scale' ? '7' : question.options[0].value;
  }
  return answers;
}

test('empty answers report all 22 missing', () => {
  const answers = {};
  assert.equal(answeredCount(answers), 0);
  assert.equal(surveyMissing(answers).length, 20);
  assert.equal(postMissing(answers).length, 2);
  assert.equal(allMissing(answers).length, 22);
  assert.equal(surveyComplete(answers), false);
  assert.equal(postComplete(answers), false);
  assert.equal(allComplete(answers), false);
});

test('answers with empty string or undefined count as missing', () => {
  const answers = { grade: '', floor: '   ', seat: undefined };
  assert.equal(isAnswered(answers, 'grade'), false);
  assert.equal(isAnswered(answers, 'floor'), false);
  assert.equal(isAnswered(answers, 'seat'), false);
  assert.equal(isAnswered({ seat: '靠窗' }, 'seat'), true);
});

test('section-level completion is independent', () => {
  const answers = fill(SECTIONS[0].questions);
  assert.equal(sectionAnsweredCount(SECTIONS[0], answers), 5);
  assert.equal(missingInSection(SECTIONS[1], answers).length, 4);
  assert.equal(surveyComplete(answers), false);
  assert.equal(answeredCount(answers), 5);
});

test('full survey + post answers complete the 22-question set', () => {
  const answers = fill(ALL_QUESTIONS);
  assert.equal(answeredCount(answers), 22);
  assert.equal(surveyComplete(answers), true);
  assert.equal(postComplete(answers), true);
  assert.equal(allComplete(answers), true);
  assert.equal(surveyMissing(answers).length, 0);
  assert.equal(postMissing(answers).length, 0);
});

test('stress answer is stored as a value and labelled out of 10', () => {
  const stress = getQuestion('stress');
  assert.equal(answerLabel(stress, { stress: '8' }), '8 / 10');
  assert.equal(answerLabel(stress, {}), '');
});

test('choice answer labels come from the schema', () => {
  assert.equal(answerLabel('grade', { grade: '高二' }), '高二');
  assert.equal(answerLabel('stayTime', { stayTime: '<30' }), '少于 30 分钟');
  assert.equal(answerLabel('unknown', { unknown: 'x' }), '');
});

test('post questions are not counted as survey questions', () => {
  const answers = fill(SECTIONS.flatMap((section) => section.questions));
  assert.equal(surveyComplete(answers), true);
  assert.equal(postComplete(answers), false);
  assert.equal(answeredCount(answers), 20);
  assert.equal(POST_SECTION.questions.length, 2);
});
