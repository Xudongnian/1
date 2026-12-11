/**
 * Schema-driven rendering for the questionnaire and post-test questions.
 * Answers stay in the caller's state; this module only renders and validates UI.
 */
import {
  POST_SECTION,
  SECTIONS,
} from './questions.js';
import { missingInQuestions } from './validation.js';
import { escapeHtml, prefersReducedMotion } from './ui.js';

const letterFor = (index) => String.fromCharCode(65 + index);

export function renderSurvey(root, answers = {}) {
  root.innerHTML = SECTIONS.map(
    (section, index) => `
      <section class="survey-section" data-section="${section.id}" ${index === 0 ? '' : 'hidden'}>
        <div class="questions">
          ${section.questions.map((question) => renderQuestion(question, answers)).join('')}
        </div>
      </section>
    `,
  ).join('');
}

export function renderPostQuestions(root, answers = {}) {
  root.innerHTML = POST_SECTION.questions
    .map((question) => renderQuestion(question, answers, { post: true }))
    .join('');
}

export function renderQuestion(question, answers = {}, { post = false } = {}) {
  const answered = answers[question.id];
  const hintId = `hint-${question.id}`;
  const errorId = `err-${question.id}`;
  const describedBy = [question.hint ? hintId : null, errorId]
    .filter(Boolean)
    .join(' ');
  const number = String(question.number).padStart(2, '0');

  const body =
    question.type === 'scale'
      ? renderScale(question, answered)
      : renderChoices(question, answered);

  return `
    <fieldset
      class="field"
      data-q="${question.id}"
      data-post="${post ? 'true' : 'false'}"
      aria-required="true"
      aria-describedby="${describedBy}"
    >
      <legend>
        <span class="q-num" aria-hidden="true">${number}</span>
        <span>${escapeHtml(question.label)}</span>
      </legend>
      ${question.hint ? `<p class="q-hint" id="${hintId}">${escapeHtml(question.hint)}</p>` : ''}
      ${body}
      <p class="field__error" id="${errorId}">
        ${question.type === 'scale' ? '请选择一个分数' : '请选择一个答案'}
      </p>
    </fieldset>
  `;
}

function renderChoices(question, answered) {
  const compact = question.options.length <= 3 ? ' choices--compact' : '';
  return `
    <div class="choices${compact}">
      ${question.options
        .map(
          (option, index) => `
        <label class="choice">
          <input
            type="radio"
            name="q-${question.id}"
            value="${escapeHtml(option.value)}"
            data-q="${question.id}"
            ${answered === option.value ? 'checked' : ''}
            required
          >
          <span class="choice__body">
            <span class="choice__key" aria-hidden="true">${letterFor(index)}</span>
            <span class="choice__label">${escapeHtml(option.label)}</span>
            <span class="choice__mark" aria-hidden="true">✓</span>
          </span>
        </label>
      `,
        )
        .join('')}
    </div>
  `;
}

function renderScale(question, answered) {
  const values = [];
  for (let value = question.min; value <= question.max; value += 1) values.push(value);

  return `
    <div class="scale">
      ${values
        .map(
          (value) => `
        <label class="scale__item">
          <input
            type="radio"
            name="q-${question.id}"
            value="${value}"
            data-q="${question.id}"
            aria-label="${value} 分"
            ${String(answered) === String(value) ? 'checked' : ''}
            required
          >
          <span>${value}</span>
        </label>
      `,
        )
        .join('')}
    </div>
    <div class="scale__legend">
      <span>${escapeHtml(question.lowLabel)}</span>
      <span>${escapeHtml(question.highLabel)}</span>
    </div>
  `;
}

export function applyAnswers(root, answers = {}) {
  for (const input of root.querySelectorAll('input[data-q]')) {
    input.checked = String(answers[input.dataset.q] ?? '') === input.value;
  }
}

/**
 * Marks every missing question in `questions` and focuses the first one.
 * Returns { ok, missing }.
 */
export function validateQuestionsUI(root, questions, answers) {
  const missing = missingInQuestions(questions, answers);
  const missingIds = new Set(missing.map((question) => question.id));
  const fields = new Map(
    [...root.querySelectorAll('.field')].map((field) => [field.dataset.q, field]),
  );

  for (const question of questions) {
    const field = fields.get(question.id);
    if (!field) continue;
    const invalid = missingIds.has(question.id);
    field.classList.toggle('is-invalid', invalid);
    field.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    if (invalid) {
      const error = field.querySelector('.field__error');
      if (error) {
        error.textContent =
          question.type === 'scale' ? '请选择一个分数' : '请选择一个答案';
      }
    }
  }

  if (missing.length > 0) {
    const firstField = fields.get(missing[0].id);
    const input = firstField?.querySelector('input');
    if (input) {
      input.focus({ preventScroll: true });
      firstField.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      });
    }
    return { ok: false, missing };
  }

  return { ok: true, missing: [] };
}

export function clearQuestionError(root, questionId) {
  const field = [...root.querySelectorAll('.field')].find(
    (element) => element.dataset.q === questionId,
  );
  if (!field) return;
  field.classList.remove('is-invalid');
  field.setAttribute('aria-invalid', 'false');
}
