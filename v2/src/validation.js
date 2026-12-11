/**
 * Validation helpers. All pure; the UI decides how to display errors.
 */
import {
  ALL_QUESTIONS,
  POST_SECTION,
  SECTIONS,
  getQuestion,
} from './questions.js';

export function isAnswered(answers, id) {
  const value = answers?.[id];
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function missingInQuestions(questions, answers) {
  return questions.filter((question) => !isAnswered(answers, question.id));
}

export function missingInSection(section, answers) {
  return missingInQuestions(section.questions, answers);
}

export function surveyMissing(answers) {
  return SECTIONS.flatMap((section) => missingInSection(section, answers));
}

export function postMissing(answers) {
  return missingInQuestions(POST_SECTION.questions, answers);
}

export function allMissing(answers) {
  return ALL_QUESTIONS.filter((question) => !isAnswered(answers, question.id));
}

export function answeredCount(answers) {
  return ALL_QUESTIONS.reduce(
    (count, question) => count + (isAnswered(answers, question.id) ? 1 : 0),
    0,
  );
}

export function sectionAnsweredCount(section, answers) {
  return section.questions.reduce(
    (count, question) => count + (isAnswered(answers, question.id) ? 1 : 0),
    0,
  );
}

export function surveyComplete(answers) {
  return surveyMissing(answers).length === 0;
}

export function postComplete(answers) {
  return postMissing(answers).length === 0;
}

export function allComplete(answers) {
  return allMissing(answers).length === 0;
}

/** Human-readable answer, used by the review and summary screens. */
export function answerLabel(questionOrId, answers) {
  const question =
    typeof questionOrId === 'string' ? getQuestion(questionOrId) : questionOrId;
  if (!question) return '';
  const value = answers?.[question.id];
  if (value === undefined || value === null || String(value).trim() === '') return '';

  if (question.type === 'scale') {
    return `${value} / ${question.max}`;
  }
  const option = question.options?.find((item) => item.value === String(value));
  return option ? option.label : String(value);
}
