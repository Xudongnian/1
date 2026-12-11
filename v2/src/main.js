/** v2 application entry point. No framework, no build step. */
import { CONFIG, IS_DEBUG, IS_RESET } from './config.js';
import {
  POST_SECTION,
  QUESTION_COUNT,
  SECTIONS,
  SURVEY_QUESTION_COUNT,
} from './questions.js';
import {
  allMissing,
  answeredCount,
  answerLabel,
  missingInSection,
  postComplete,
  postMissing,
  sectionAnsweredCount,
  surveyComplete,
  surveyMissing,
} from './validation.js';
import { displayMs, summarize } from './stats.js';
import { clearKey, readDraft, writeDraft } from './storage.js';
import { publicPayload, toPrettyJson, withAccessKey } from './payload.js';
import { postSubmission } from './submit.js';
import {
  clearQuestionError,
  renderPostQuestions,
  renderSurvey,
  validateQuestionsUI,
} from './survey.js';
import { createReactionTest } from './reaction.js';
import * as ui from './ui.js';

const el = {};
const state = {
  sessionId: '',
  startedAt: null,
  consent: false,
  consentAt: null,
  answers: {},
  step: 'consent',
  sectionIndex: 0,
  reaction: {
    records: [],
    timestamps: [],
    falseStarts: 0,
    timeouts: 0,
    cancelled: 0,
    practiceMs: null,
    practiceSkipped: false,
  },
  submit: {
    status: 'idle',
    error: null,
    submittedAt: null,
    payload: null,
  },
};

const STEPS = [
  { key: 'consent', label: '知情同意', index: 0 },
  ...SECTIONS.map((section, index) => ({
    key: `section-${index}`,
    label: section.short,
    index: index + 1,
  })),
  { key: 'review', label: '检查答案', index: SECTIONS.length + 1 },
  { key: 'test', label: '反应测试', index: SECTIONS.length + 2 },
  { key: 'submit', label: '提交', index: SECTIONS.length + 3 },
];

let storage = null;
let hasDraft = false;
let resumeStep = null;
let saveTimer = 0;
let reaction = null;

init();

function init() {
  cacheElements();

  storage = getStorage();
  if (IS_RESET && storage) clearKey(storage, CONFIG.draft.key);

  if (storage) {
    const draft = readDraft(storage, CONFIG.draft.key, {
      schemaVersion: CONFIG.schemaVersion,
      ttl: CONFIG.draft.ttl,
      now: Date.now(),
    });
    if (draft) {
      hydrate(draft);
      hasDraft = true;
      resumeStep = state.step !== 'consent' ? state.step : null;
    }
  }

  if (IS_DEBUG) el.debugBanner.hidden = false;
  configureContact();

  el.totalCount.textContent = String(QUESTION_COUNT);
  renderSurvey(el.surveySections, state.answers);
  renderPostQuestions(el.postQuestions, state.answers);
  setupReaction();
  bindEvents();

  updateProgress();
  updateRail();

  if (state.step === 'done' && state.submit.status === 'success') {
    goTo('done', { focus: false, skipSave: true });
    ui.setSaveState('已提交');
  } else {
    goTo('consent', { focus: false, skipSave: true });
    ui.setSaveState(
      hasDraft ? '已恢复上次草稿' : storage ? '仅保存在本机' : '无法保存（隐私模式）',
    );
  }

  if (IS_DEBUG) {
    ui.toast('调试模式：不会真正提交', { duration: 3200 });
  }
}

function cacheElements() {
  const ids = [
    'debugBanner',
    'saveState',
    'progressRing',
    'ringValue',
    'ringPercent',
    'answeredCount',
    'totalCount',
    'roundSummary',
    'steps',
    'live',
    'consentCheck',
    'startSurvey',
    'restartDraft',
    'resumeBanner',
    'resumeText',
    'consentHint',
    'contactLine',
    'contactText',
    'surveyForm',
    'surveySections',
    'surveyEyebrow',
    'surveyTitle',
    'surveyIntro',
    'surveyProgressText',
    'sectionState',
    'surveyBack',
    'surveyNext',
    'surveyHint',
    'reviewList',
    'reviewNotice',
    'reviewBack',
    'reviewNext',
    'reviewHint',
    'practiceStatus',
    'practiceBtn',
    'skipPractice',
    'prepareBack',
    'roundDots',
    'roundMode',
    'stage',
    'stageHint',
    'stageMain',
    'stageSub',
    'testPrimary',
    'testCancel',
    'testStats',
    'exitTest',
    'avgBig',
    'avgSub',
    'medianVal',
    'bestVal',
    'worstVal',
    'sdVal',
    'chart',
    'chartNote',
    'outlierNote',
    'postQuestions',
    'submitStatus',
    'submitBtn',
    'copyBtn',
    'downloadBtn',
    'payloadPreview',
    'doneSession',
    'doneTime',
    'doneNote',
    'doneCopy',
    'doneDownload',
    'restartBtn',
  ];
  for (const id of ids) el[id] = document.getElementById(id);
  el.screens = Object.fromEntries(
    [...document.querySelectorAll('.screen')].map((screen) => [
      screen.dataset.screen,
      screen,
    ]),
  );
}

function getStorage() {
  try {
    const candidate = window.localStorage;
    const probe = '__focus_study_probe__';
    candidate.setItem(probe, '1');
    candidate.removeItem(probe);
    return candidate;
  } catch {
    return null;
  }
}

function hydrate(draft) {
  if (!draft || typeof draft !== 'object') return;
  state.sessionId = typeof draft.sessionId === 'string' ? draft.sessionId : '';
  state.startedAt = typeof draft.startedAt === 'string' ? draft.startedAt : null;
  state.consent = Boolean(draft.consent);
  state.consentAt = typeof draft.consentAt === 'string' ? draft.consentAt : null;
  state.answers =
    draft.answers && typeof draft.answers === 'object' ? { ...draft.answers } : {};

  const saved = draft.reaction && typeof draft.reaction === 'object' ? draft.reaction : {};
  state.reaction.records = Array.isArray(saved.records)
    ? saved.records.filter((value) => Number.isFinite(value)).slice(0, CONFIG.rounds)
    : [];
  state.reaction.timestamps = Array.isArray(saved.timestamps)
    ? saved.timestamps.slice(0, CONFIG.rounds)
    : [];
  state.reaction.falseStarts = toCount(saved.falseStarts);
  state.reaction.timeouts = toCount(saved.timeouts);
  state.reaction.cancelled = toCount(saved.cancelled);
  state.reaction.practiceMs = Number.isFinite(saved.practiceMs) ? saved.practiceMs : null;
  state.reaction.practiceSkipped = Boolean(saved.practiceSkipped);

  state.sectionIndex = ui.clamp(
    Number.parseInt(draft.sectionIndex, 10) || 0,
    0,
    SECTIONS.length - 1,
  );

  let step = normalizeStep(draft.step);
  if (step === 'test') step = 'prepare';
  if (step === 'results' && state.reaction.records.length < CONFIG.rounds) step = 'prepare';
  if (step === 'done' && draft.submit?.status !== 'success') step = 'results';
  if (!state.consent && step !== 'consent') step = 'consent';
  state.step = step;

  state.submit = {
    status: draft.submit?.status === 'success' ? 'success' : 'idle',
    error: null,
    submittedAt:
      typeof draft.submit?.submittedAt === 'string' ? draft.submit.submittedAt : null,
    payload:
      draft.submit?.payload && typeof draft.submit.payload === 'object'
        ? draft.submit.payload
        : null,
  };
}

function normalizeStep(step) {
  return ['consent', 'survey', 'review', 'prepare', 'test', 'results', 'done'].includes(
    step,
  )
    ? step
    : 'consent';
}

function toCount(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : 0;
}

function configureContact() {
  if (CONFIG.contact && el.contactLine && el.contactText) {
    el.contactLine.hidden = false;
    el.contactText.textContent = CONFIG.contact;
  }
}

function setupReaction() {
  reaction = createReactionTest({
    config: CONFIG.reaction,
    stage: el.stage,
    onPhase: handlePhase,
    onTrial: handleTrial,
    onCount: handleCount,
  });
}

function bindEvents() {
  el.consentCheck.addEventListener('change', () => {
    state.consent = el.consentCheck.checked;
    if (state.consent && !state.consentAt) {
      state.consentAt = new Date().toISOString();
    }
    applyConsentUI();
  });

  el.startSurvey.addEventListener('click', startSurvey);
  el.restartDraft.addEventListener('click', restartAll);

  el.surveyForm.addEventListener('submit', (event) => event.preventDefault());
  el.surveyForm.addEventListener('change', handleSurveyChange);
  el.surveyBack.addEventListener('click', () => {
    if (state.sectionIndex > 0) {
      goTo('survey', { sectionIndex: state.sectionIndex - 1 });
    } else {
      goTo('consent');
    }
  });
  el.surveyNext.addEventListener('click', () => {
    if (!validateCurrentSection()) return;
    if (state.sectionIndex < SECTIONS.length - 1) {
      goTo('survey', { sectionIndex: state.sectionIndex + 1 });
    } else {
      goTo('review');
    }
  });

  el.reviewList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-section]');
    if (!button) return;
    goTo('survey', { sectionIndex: Number(button.dataset.editSection) });
  });
  el.reviewBack.addEventListener('click', () => {
    goTo('survey', { sectionIndex: SECTIONS.length - 1 });
  });
  el.reviewNext.addEventListener('click', () => {
    if (!surveyComplete(state.answers)) {
      ui.toast('还有题目没有回答', { tone: 'error' });
      return;
    }
    goTo(state.reaction.records.length >= CONFIG.rounds ? 'results' : 'prepare');
  });

  el.prepareBack.addEventListener('click', () => goTo('review'));
  el.practiceBtn.addEventListener('click', () => {
    if (!surveyComplete(state.answers)) {
      goTo('review');
      return;
    }
    if (state.reaction.practiceMs !== null || state.reaction.practiceSkipped) {
      goTo('test');
      return;
    }
    startTestFlow({ practice: true });
  });
  el.skipPractice.addEventListener('click', () => {
    state.reaction.practiceSkipped = true;
    scheduleSave(true);
    goTo('test');
  });

  el.testPrimary.addEventListener('click', nextTestAction);
  el.testCancel.addEventListener('click', () => {
    reaction?.cancel('manual');
  });
  el.exitTest.addEventListener('click', exitTest);

  el.postQuestions.addEventListener('change', handlePostChange);
  el.submitBtn.addEventListener('click', handleSubmit);
  el.copyBtn.addEventListener('click', handleCopy);
  el.downloadBtn.addEventListener('click', handleDownload);

  el.doneCopy.addEventListener('click', handleCopy);
  el.doneDownload.addEventListener('click', handleDownload);
  el.restartBtn.addEventListener('click', restartAll);

  el.steps.addEventListener('click', (event) => {
    const button = event.target.closest('.step');
    if (!button || button.disabled) return;
    navigateRail(Number(button.dataset.index));
  });

  window.addEventListener('beforeunload', handleBeforeUnload);
  window.addEventListener('pagehide', () => saveNow());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
  });
  window.addEventListener('unhandledrejection', (event) => {
    console.error(event.reason);
    ui.toast('页面出现异常，草稿已保存', { tone: 'error' });
  });
}

// ---------------------------------------------------------------------------
// Navigation / screens
// ---------------------------------------------------------------------------

function goTo(step, { sectionIndex, focus = true, skipSave = false } = {}) {
  if (step === 'results' && state.reaction.records.length < CONFIG.rounds) {
    step = 'prepare';
  }
  if ((step === 'prepare' || step === 'test') && !surveyComplete(state.answers)) {
    step = 'review';
  }
  if (step === 'done' && state.submit.status !== 'success') {
    step = 'results';
  }

  if (step === 'consent' && state.step !== 'consent') {
    // Keep what the user was doing so "继续上次填写" can return there.
    resumeStep = state.step;
  }

  state.step = step;
  if (step === 'survey') {
    if (Number.isInteger(sectionIndex)) {
      state.sectionIndex = ui.clamp(sectionIndex, 0, SECTIONS.length - 1);
    }
    state.sectionIndex = ui.clamp(state.sectionIndex, 0, SECTIONS.length - 1);
    showSurveySection(state.sectionIndex);
    ui.showScreen(el.screens.survey, { focus });
  } else if (step === 'consent') {
    applyConsentUI();
    ui.showScreen(el.screens.consent, { focus });
  } else if (step === 'review') {
    renderReview();
    ui.showScreen(el.screens.review, { focus });
  } else if (step === 'prepare') {
    renderPrepare();
    ui.showScreen(el.screens.prepare, { focus });
  } else if (step === 'test') {
    reaction?.reset('enter');
    renderTest();
    ui.showScreen(el.screens.test, { focus });
  } else if (step === 'results') {
    renderResults();
    ui.showScreen(el.screens.results, { focus });
  } else if (step === 'done') {
    renderDone();
    ui.showScreen(el.screens.done, { focus });
  }

  updateProgress();
  updateRail();
  if (!skipSave) scheduleSave();
  ui.announce(stepLabel(step));
}

function stepLabel(step) {
  if (step === 'survey') return SECTIONS[state.sectionIndex]?.short || '问卷';
  return (
    {
      consent: '知情同意',
      review: '检查答案',
      prepare: '测试准备',
      test: '反应测试',
      results: '结果与提交',
      done: '完成',
    }[step] || ''
  );
}

function navigateRail(index) {
  if (state.step === 'done') return;
  const active = activeRailIndex();
  if (index === active) return;
  if (index === 0) {
    goTo('consent');
    return;
  }
  if (index >= 1 && index <= SECTIONS.length) {
    goTo('survey', { sectionIndex: index - 1 });
    return;
  }
  if (index === SECTIONS.length + 1) {
    goTo('review');
    return;
  }
  if (index === SECTIONS.length + 2) {
    if (state.step === 'test') return;
    goTo('prepare');
    return;
  }
  if (index === SECTIONS.length + 3 && state.reaction.records.length >= CONFIG.rounds) {
    goTo('results');
  }
}

function activeRailIndex() {
  if (state.step === 'consent') return 0;
  if (state.step === 'survey') return 1 + state.sectionIndex;
  if (state.step === 'review') return SECTIONS.length + 1;
  if (state.step === 'prepare' || state.step === 'test') return SECTIONS.length + 2;
  return SECTIONS.length + 3;
}

function railDone(index) {
  if (index === 0) return state.consent;
  if (index >= 1 && index <= SECTIONS.length) {
    const section = SECTIONS[index - 1];
    return sectionAnsweredCount(section, state.answers) === section.questions.length;
  }
  if (index === SECTIONS.length + 1) return surveyComplete(state.answers);
  if (index === SECTIONS.length + 2) {
    return state.reaction.records.length >= CONFIG.rounds;
  }
  return state.step === 'done' && state.submit.status === 'success';
}

function updateRail() {
  if (!el.steps) return;
  const active = activeRailIndex();
  const locked = state.step === 'done';
  el.steps.innerHTML = STEPS.map((step) => {
    const done = railDone(step.index);
    const isActive = step.index === active;
    const clickable =
      !locked &&
      !isActive &&
      step.index <= active &&
      !(step.index === 0 && state.sessionId);
    const classes = [
      'step',
      done ? 'is-done' : '',
      isActive ? 'is-active' : '',
      clickable ? 'is-clickable' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `
      <li>
        <button
          class="${classes}"
          type="button"
          data-index="${step.index}"
          ${clickable ? '' : 'disabled'}
          ${isActive ? 'aria-current="step"' : ''}
        >
          <span class="step__dot" aria-hidden="true">${done ? '✓' : step.index + 1}</span>
          <span class="step__label">${ui.escapeHtml(step.label)}</span>
        </button>
      </li>
    `;
  }).join('');
}

function updateProgress() {
  const answered = answeredCount(state.answers);
  ui.setRing(QUESTION_COUNT > 0 ? (answered / QUESTION_COUNT) * 100 : 0);
  el.answeredCount.textContent = String(answered);
  el.roundSummary.textContent = `反应测试 ${state.reaction.records.length} / ${CONFIG.rounds} 轮${
    state.reaction.practiceMs !== null ? ' · 已练习' : ''
  }`;
}

// ---------------------------------------------------------------------------
// Consent
// ---------------------------------------------------------------------------

function applyConsentUI() {
  el.consentCheck.checked = state.consent;
  el.startSurvey.disabled = !el.consentCheck.checked;
  el.startSurvey.textContent = hasDraft ? '继续上次填写 →' : '开始问卷 →';
  el.restartDraft.hidden = !hasDraft;
  el.resumeBanner.hidden = !hasDraft;
  el.consentHint.textContent = state.consent
    ? '已同意，可以继续'
    : '勾选上方同意后即可开始';

  if (hasDraft) {
    const target = resumeStep || state.step;
    el.resumeText.textContent = `上次填到「${stepLabel(target)}」，已恢复 ${answeredCount(
      state.answers,
    )} / ${QUESTION_COUNT} 题。`;
  }
}

function startSurvey() {
  if (!el.consentCheck.checked) return;
  state.consent = true;
  if (!state.consentAt) state.consentAt = new Date().toISOString();
  if (!state.sessionId) state.sessionId = ui.uid();
  if (!state.startedAt) state.startedAt = new Date().toISOString();

  const target = resumeStep || (hasDraft && state.step !== 'consent' ? state.step : 'survey');
  resumeStep = null;
  scheduleSave(true);
  goTo(target);
  ui.toast(hasDraft ? '已继续上次填写' : '已开始，答案会自动保存');
}

// ---------------------------------------------------------------------------
// Survey
// ---------------------------------------------------------------------------

function showSurveySection(index) {
  const sections = [...el.surveySections.querySelectorAll('.survey-section')];
  sections.forEach((section, sectionIndex) => {
    section.hidden = sectionIndex !== index;
  });

  const section = SECTIONS[index];
  if (!section) return;
  el.surveyEyebrow.textContent = section.part;
  el.surveyTitle.textContent = section.title;
  el.surveyIntro.textContent = section.intro;
  el.surveyProgressText.textContent = `第 ${index + 1} / ${SECTIONS.length} 部分`;
  el.surveyBack.textContent = index === 0 ? '← 返回说明' : '← 上一步';
  el.surveyNext.textContent =
    index === SECTIONS.length - 1 ? '检查答案 →' : '下一步 →';
  updateSectionMeta();
}

function updateSectionMeta() {
  const section = SECTIONS[state.sectionIndex];
  if (!section) return;
  const count = sectionAnsweredCount(section, state.answers);
  el.sectionState.textContent = `${count} / ${section.questions.length} 已答`;
  el.surveyHint.textContent =
    count === section.questions.length
      ? '这一部分已完成'
      : `还有 ${section.questions.length - count} 题`;
}

function handleSurveyChange(event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
  const questionId = input.dataset.q;
  if (!questionId) return;

  state.answers[questionId] = input.value;
  clearQuestionError(el.surveySections, questionId);
  updateSectionMeta();
  updateProgress();
  updateRail();
  scheduleSave();
}

function validateCurrentSection() {
  const section = SECTIONS[state.sectionIndex];
  const sectionElement = [...el.surveySections.querySelectorAll('.survey-section')][
    state.sectionIndex
  ];
  const result = validateQuestionsUI(sectionElement, section.questions, state.answers);
  if (!result.ok) {
    ui.toast('还有题目没有回答', { tone: 'error' });
    ui.announce(`还有 ${result.missing.length} 题没有回答`);
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Review
// ---------------------------------------------------------------------------

function renderReview() {
  const missing = surveyMissing(state.answers);
  el.reviewList.innerHTML = SECTIONS.map((section, index) => {
    const sectionMissing = missingInSection(section, state.answers);
    const rows = section.questions
      .map((question) => {
        const label = answerLabel(question, state.answers);
        return `
          <div class="review-row">
            <dt>${question.number}. ${ui.escapeHtml(question.label)}</dt>
            <dd class="${label ? '' : 'is-missing'}">${
              label ? ui.escapeHtml(label) : '未答'
            }</dd>
          </div>
        `;
      })
      .join('');
    return `
      <article class="review-card ${sectionMissing.length ? 'is-missing' : ''}">
        <div class="review-card__head">
          <div>
            <p class="eyebrow">${ui.escapeHtml(section.part)}</p>
            <h3>${ui.escapeHtml(section.short)}</h3>
          </div>
          <button class="review-edit" type="button" data-edit-section="${index}">修改</button>
        </div>
        <dl class="review-rows">${rows}</dl>
      </article>
    `;
  }).join('');

  el.reviewNotice.hidden = missing.length === 0;
  if (missing.length > 0) {
    el.reviewNotice.textContent = `还有 ${missing.length} 题没有回答，点「修改」补上再继续。`;
  }
  el.reviewNext.disabled = missing.length > 0;
  el.reviewNext.textContent =
    state.reaction.records.length >= CONFIG.rounds
      ? '查看测试结果 →'
      : '确认，进入反应测试 →';
  el.reviewHint.textContent =
    missing.length > 0
      ? `已答 ${SURVEY_QUESTION_COUNT - missing.length} / ${SURVEY_QUESTION_COUNT}`
      : `${SURVEY_QUESTION_COUNT} / ${SURVEY_QUESTION_COUNT} 已答`;
}

// ---------------------------------------------------------------------------
// Prepare
// ---------------------------------------------------------------------------

function renderPrepare() {
  const practiceDone = state.reaction.practiceMs !== null;
  const skipped = state.reaction.practiceSkipped;

  if (practiceDone) {
    el.practiceStatus.textContent = `练习完成 · ${displayMs(
      state.reaction.practiceMs,
    )} ms。准备好就开始正式测试。`;
    el.practiceBtn.textContent = '开始正式测试 →';
    el.skipPractice.hidden = true;
  } else if (skipped) {
    el.practiceStatus.textContent = '已跳过练习，将直接开始正式测试。';
    el.practiceBtn.textContent = '开始第 1 轮 →';
    el.skipPractice.hidden = true;
  } else {
    el.practiceStatus.textContent = '先用一轮练习熟悉节奏，不计入成绩。';
    el.practiceBtn.textContent = '开始练习 →';
    el.skipPractice.hidden = false;
  }
}

function startTestFlow({ practice = false } = {}) {
  if (!surveyComplete(state.answers)) {
    goTo('review');
    return;
  }
  goTo('test');
  if (practice) {
    window.setTimeout(() => {
      if (state.step === 'test') reaction?.start('practice');
    }, 320);
  }
}

// ---------------------------------------------------------------------------
// Reaction test
// ---------------------------------------------------------------------------

function needsPractice() {
  return (
    state.reaction.practiceMs === null &&
    !state.reaction.practiceSkipped &&
    state.reaction.records.length === 0
  );
}

function renderTest() {
  renderRoundDots();
  updateRoundMode();
  updateTestStats();

  if (state.reaction.records.length >= CONFIG.rounds) {
    showCompleteStage();
    return;
  }

  el.stage.dataset.phase = 'idle';
  const sub = state.reaction.practiceMs !== null
    ? '练习已完成，开始正式测试'
    : state.reaction.practiceSkipped
      ? '已跳过练习'
      : '建议先做一轮练习';
  setStage('准备好后，点击下方按钮开始', '—', sub);
  setTestControls({
    primaryText: needsPractice()
      ? '开始练习 →'
      : `开始第 ${state.reaction.records.length + 1} 轮 →`,
    cancel: false,
  });
}

function showCompleteStage() {
  el.stage.dataset.phase = 'complete';
  const summary = summarize(state.reaction.records, {
    minValid: CONFIG.reaction.minValid,
    maxValid: CONFIG.reaction.maxValid,
  });
  setStage('5 轮完成', `${displayMs(summary.avg)} ms`, '可以查看结果了');
  setTestControls({ primaryText: '查看结果 →', cancel: false });
}

function renderRoundDots() {
  const completed = state.reaction.records.length;
  el.roundDots.innerHTML = Array.from({ length: CONFIG.rounds }, (_, index) => {
    const done = index < completed;
    const current = index === completed && completed < CONFIG.rounds;
    const classes = [
      'round-dot',
      done ? 'is-done' : '',
      current ? 'is-current' : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `<span class="${classes}" aria-label="第 ${index + 1} 轮${
      done ? '已完成' : current ? '进行中' : '未开始'
    }" ${current ? 'aria-current="step"' : ''}>${done ? '✓' : index + 1}</span>`;
  }).join('');
}

function updateRoundMode() {
  const practicing =
    (reaction?.getMode() === 'practice' && state.reaction.practiceMs === null) ||
    (needsPractice() && reaction?.getPhase() === 'idle');
  el.roundMode.textContent = practicing ? '练习轮' : '正式测试';
  el.roundDots.classList.toggle('is-practice', practicing);
}

function updateTestStats() {
  const values = [
    ['已完成', `${state.reaction.records.length} / ${CONFIG.rounds}`],
    ['抢跑', String(state.reaction.falseStarts)],
    ['超时', String(state.reaction.timeouts)],
    ['作废', String(state.reaction.cancelled)],
  ];
  el.testStats.innerHTML = values
    .map(
      ([label, value]) =>
        `<div class="test-stat"><span>${label}</span><strong>${ui.escapeHtml(
          value,
        )}</strong></div>`,
    )
    .join('');
  el.testStats.hidden =
    state.reaction.records.length === 0 &&
    state.reaction.falseStarts === 0 &&
    state.reaction.timeouts === 0 &&
    state.reaction.cancelled === 0;
}

function setStage(hint, main, sub) {
  el.stageHint.textContent = hint;
  el.stageMain.textContent = main;
  el.stageSub.textContent = sub;
}

function setTestControls({ primaryText = null, cancel = false } = {}) {
  el.testPrimary.hidden = primaryText === null;
  if (primaryText !== null) el.testPrimary.textContent = primaryText;
  el.testCancel.hidden = !cancel;
}

function handlePhase(phase, detail = {}) {
  if (phase === 'idle' && state.reaction.records.length >= CONFIG.rounds) {
    showCompleteStage();
    updateTestStats();
    return;
  }

  switch (phase) {
    case 'arming':
      setStage('保持专注', '等待', '变绿后立刻点击');
      el.stage.setAttribute('aria-label', '等待变绿');
      setTestControls({ primaryText: null, cancel: true });
      ui.announce('等待变绿');
      break;
    case 'go':
      setStage('', '点击', '现在');
      el.stage.setAttribute('aria-label', '变绿了，立刻点击');
      setTestControls({ primaryText: null, cancel: true });
      ui.announce('变绿了，点击');
      break;
    case 'tooEarly':
      setStage('太早了', '本轮作废', '等变绿再点，重试一次');
      el.stage.setAttribute('aria-label', '太早了，本轮作废');
      setTestControls({ primaryText: '重试本轮 →', cancel: false });
      el.testPrimary.focus({ preventScroll: true });
      ui.announce('太早了，本轮作废');
      break;
    case 'timeout':
      setStage('超时', '本轮作废', '3 秒内没有点击，重试一次');
      el.stage.setAttribute('aria-label', '超时，本轮作废');
      setTestControls({ primaryText: '重试本轮 →', cancel: false });
      el.testPrimary.focus({ preventScroll: true });
      ui.announce('超时，本轮作废');
      break;
    case 'scored': {
      const ms = detail.ms;
      if (detail.mode === 'practice') {
        setStage('练习完成', `${displayMs(ms)} ms`, '这一轮不计入成绩');
        setTestControls({ primaryText: '开始正式测试 →', cancel: false });
        ui.announce(`练习完成，${ms} 毫秒`);
      } else {
        const count = state.reaction.records.length;
        if (count >= CONFIG.rounds) {
          showCompleteStage();
          ui.announce('五轮完成');
        } else {
          const left = CONFIG.rounds - count;
          setStage(`第 ${count} 轮完成`, `${displayMs(ms)} ms`, `还剩 ${left} 轮`);
          setTestControls({ primaryText: '下一轮 →', cancel: false });
          ui.announce(`第 ${count} 轮，${ms} 毫秒`);
        }
      }
      break;
    }
    case 'idle': {
      if (detail.reason === 'hidden') {
        setStage('已暂停', '本轮作废', '离开页面时本轮自动作废');
        ui.announce('已暂停，本轮作废');
      } else if (detail.reason === 'manual' || detail.reason === 'exit') {
        setStage('本轮已作废', '—', '调整一下，重新开始');
      } else {
        setStage('准备好后，点击下方按钮开始', '—', '等待变绿，不要提前按');
      }
      const label = needsPractice()
        ? detail.reason === 'manual'
          ? '重新开始练习 →'
          : '开始练习 →'
        : `开始第 ${state.reaction.records.length + 1} 轮 →`;
      setTestControls({ primaryText: label, cancel: false });
      if (detail.reason === 'manual' || detail.reason === 'hidden') {
        el.testPrimary.focus({ preventScroll: true });
      }
      break;
    }
    default:
      break;
  }
  updateRoundMode();
  updateTestStats();
}

function handleTrial({ ms, mode, at }) {
  if (mode === 'practice') {
    state.reaction.practiceMs = ms;
    state.reaction.practiceSkipped = false;
  } else {
    if (state.reaction.records.length >= CONFIG.rounds) return;
    state.reaction.records.push(ms);
    state.reaction.timestamps.push(at || new Date().toISOString());
  }
  scheduleSave(true);
  updateProgress();
  updateRail();
  updateTestStats();
  renderRoundDots();
}

function handleCount(kind) {
  if (kind === 'falseStart') {
    state.reaction.falseStarts += 1;
  } else if (kind === 'timeout') {
    state.reaction.timeouts += 1;
  } else {
    state.reaction.cancelled += 1;
  }
  scheduleSave();
  updateTestStats();
}

function nextTestAction() {
  if (state.reaction.records.length >= CONFIG.rounds) {
    goTo('results');
    return;
  }
  if (!surveyComplete(state.answers)) {
    goTo('review');
    return;
  }
  const phase = reaction?.getPhase();
  if (phase === 'arming' || phase === 'go') return;
  reaction?.start(needsPractice() ? 'practice' : 'test');
}

function exitTest() {
  if (state.reaction.records.length >= CONFIG.rounds) {
    goTo('results');
    return;
  }
  if (
    !window.confirm(
      '退出测试？已完成的轮次会保留，当前这一轮会作废。',
    )
  ) {
    return;
  }
  const phase = reaction?.getPhase();
  if (phase === 'arming' || phase === 'go') {
    reaction?.cancel('exit');
  } else {
    reaction?.reset('exit');
  }
  goTo('prepare');
}

// ---------------------------------------------------------------------------
// Results / submit
// ---------------------------------------------------------------------------

function renderResults() {
  if (state.reaction.records.length < CONFIG.rounds) {
    goTo('prepare');
    return;
  }

  const records = state.reaction.records;
  const summary = summarize(records, {
    minValid: CONFIG.reaction.minValid,
    maxValid: CONFIG.reaction.maxValid,
  });

  el.avgBig.textContent = displayMs(summary.avg);
  el.avgSub.textContent = `${records.length} 轮平均 · 标准差 ${displayMs(
    summary.sd,
  )} ms`;
  el.medianVal.textContent = displayMs(summary.median);
  el.bestVal.textContent = displayMs(summary.best);
  el.worstVal.textContent = displayMs(summary.worst);
  el.sdVal.textContent = displayMs(summary.sd);

  const max = Math.max(...records, 1);
  el.chart.innerHTML = records
    .map(
      (value, index) => `
      <div class="bar" role="img" aria-label="第 ${index + 1} 轮 ${value} 毫秒">
        <span class="bar__value">${value}</span>
        <div class="bar__fill" style="height:${Math.max(
          6,
          Math.round((value / max) * 100),
        )}%"></div>
        <span class="bar__label">${index + 1}</span>
      </div>
    `,
    )
    .join('');
  el.chart.setAttribute(
    'aria-label',
    `五轮反应时间：${records.map((value, index) => `第 ${index + 1} 轮 ${value} 毫秒`).join('，')}`,
  );

  const flagged = summary.flags
    .map((flag, index) => (flag ? index + 1 : null))
    .filter(Boolean);
  el.outlierNote.hidden = flagged.length === 0;
  if (flagged.length > 0) {
    el.outlierNote.textContent = `第 ${flagged.join(
      '、',
    )} 轮超出 ${CONFIG.reaction.minValid}–${CONFIG.reaction.maxValid} ms 的常见范围，已保留并在数据中标记。`;
  }

  if (!el.postQuestions.querySelector('input')) {
    renderPostQuestions(el.postQuestions, state.answers);
  }

  el.payloadPreview.hidden = true;
  updateSubmitUI();
}

function handlePostChange(event) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
  const questionId = input.dataset.q;
  if (!questionId) return;

  state.answers[questionId] = input.value;
  clearQuestionError(el.postQuestions, questionId);
  updateSubmitUI();
  updateProgress();
  updateRail();
  scheduleSave();
}

function updateSubmitUI() {
  const missing = postMissing(state.answers);
  const submitting = state.submit.status === 'submitting';
  const canSubmit =
    state.reaction.records.length >= CONFIG.rounds &&
    missing.length === 0 &&
    !submitting &&
    state.submit.status !== 'success';

  el.submitBtn.disabled = !canSubmit;
  el.submitBtn.textContent = submitting ? '正在提交…' : '提交全部数据';

  el.submitStatus.classList.remove('is-error', 'is-success');
  if (state.submit.status === 'error') {
    el.submitStatus.textContent = state.submit.error || '提交失败，请重试或复制结果。';
    el.submitStatus.classList.add('is-error');
  } else if (submitting) {
    el.submitStatus.textContent = '正在发送，请稍候…';
  } else if (missing.length > 0) {
    el.submitStatus.textContent = `还有 ${missing.length} 题没答（最后两个小问题）`;
  } else {
    el.submitStatus.textContent = '数据会发送给研究者，提交后不能修改。';
  }
}

async function handleSubmit() {
  if (state.submit.status === 'submitting') return;
  if (state.reaction.records.length < CONFIG.rounds) return;

  if (!postComplete(state.answers) || allMissing(state.answers).length > 0) {
    validateQuestionsUI(el.postQuestions, POST_SECTION.questions, state.answers);
    ui.toast('还有题目没有回答', { tone: 'error' });
    return;
  }

  const payload = publicPayload(state);
  state.submit.status = 'submitting';
  state.submit.error = null;
  updateSubmitUI();
  scheduleSave(true);

  try {
    if (IS_DEBUG) {
      await ui.sleep(500);
    } else {
      await postSubmission(withAccessKey(payload), {
        endpoint: CONFIG.web3forms.endpoint,
        timeoutMs: CONFIG.submitTimeout,
      });
    }
  } catch (error) {
    state.submit.status = 'error';
    state.submit.error = error?.message || String(error) || '提交失败';
    updateSubmitUI();
    scheduleSave(true);
    ui.announce('提交失败，可以重试或复制结果');
    ui.toast('提交失败，请重试或复制结果', { tone: 'error' });
    return;
  }

  state.submit.status = 'success';
  state.submit.submittedAt = new Date().toISOString();
  state.submit.payload = payload;
  goTo('done', { skipSave: true });
  saveNow();
  ui.setSaveState('已提交');
  ui.toast('提交成功');
}

function handleCopy() {
  const payload = state.submit.payload || publicPayload(state);
  const text = toPrettyJson(payload);

  ui.copyText(text).then((ok) => {
    if (ok) {
      ui.toast('结果已复制');
    } else {
      showPayloadFallback(text);
      ui.toast('浏览器不允许自动复制，已展开 JSON，请手动选择', { tone: 'error' });
    }
  });
}

function showPayloadFallback(text) {
  if (state.step === 'done') {
    const card = document.querySelector('.done-card');
    if (!card) return;
    let preview = card.querySelector('pre.payload-preview.local');
    if (!preview) {
      preview = document.createElement('pre');
      preview.className = 'payload-preview local';
      card.appendChild(preview);
    }
    preview.textContent = text;
    preview.hidden = false;
    preview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    return;
  }

  el.payloadPreview.hidden = false;
  el.payloadPreview.textContent = text;
  el.payloadPreview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function handleDownload() {
  const payload = state.submit.payload || publicPayload(state);
  const id = (state.sessionId || 'result').slice(0, 8);
  ui.downloadJson(`attention-study-${id}.json`, toPrettyJson(payload));
  ui.toast('文件已开始下载');
}

// ---------------------------------------------------------------------------
// Done / persistence
// ---------------------------------------------------------------------------

function renderDone() {
  if (state.submit.status !== 'success') {
    goTo('results');
    return;
  }
  el.doneSession.textContent = state.sessionId
    ? state.sessionId.slice(0, 8)
    : '—';
  el.doneTime.textContent = state.submit.submittedAt
    ? ui.formatTime(state.submit.submittedAt)
    : '';
  el.doneNote.textContent = IS_DEBUG
    ? '调试模式：以上数据没有真正发送给研究者。'
    : '数据已通过加密连接发送给研究者，感谢你的参与。';
}

function restartAll() {
  if (!window.confirm('清空本机草稿并重新开始？已填写的内容不会保留。')) return;
  if (storage) clearKey(storage, CONFIG.draft.key);
  window.location.reload();
}

function serializeState() {
  return {
    schemaVersion: CONFIG.schemaVersion,
    sessionId: state.sessionId,
    startedAt: state.startedAt,
    consent: state.consent,
    consentAt: state.consentAt,
    answers: { ...state.answers },
    step: state.step,
    sectionIndex: state.sectionIndex,
    reaction: {
      records: [...state.reaction.records],
      timestamps: [...state.reaction.timestamps],
      falseStarts: state.reaction.falseStarts,
      timeouts: state.reaction.timeouts,
      cancelled: state.reaction.cancelled,
      practiceMs: state.reaction.practiceMs,
      practiceSkipped: state.reaction.practiceSkipped,
    },
    submit: {
      status: state.submit.status === 'submitting' ? 'idle' : state.submit.status,
      submittedAt: state.submit.submittedAt,
      payload: state.submit.payload,
    },
  };
}

function scheduleSave(immediate = false) {
  if (!storage || !state.sessionId) return;
  if (state.step === 'consent') return;
  window.clearTimeout(saveTimer);
  ui.setSaveState('保存中…', { busy: true });
  if (immediate) {
    saveNow();
  } else {
    saveTimer = window.setTimeout(saveNow, 300);
  }
}

function saveNow() {
  if (!storage || !state.sessionId) return false;
  if (state.step === 'consent') return false;

  const ok = writeDraft(storage, CONFIG.draft.key, serializeState(), {
    schemaVersion: CONFIG.schemaVersion,
  });
  if (ok) {
    hasDraft = true;
    ui.setSaveState(`已保存 · ${clock()}`, { busy: false });
  } else {
    ui.setSaveState('保存失败（存储空间不足）', { busy: false });
  }
  return ok;
}

function clock() {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
  } catch {
    return '';
  }
}

function handleBeforeUnload(event) {
  if (state.step === 'done' || state.step === 'consent') return;
  if (!state.sessionId) return;
  const dirty =
    answeredCount(state.answers) > 0 ||
    state.reaction.records.length > 0 ||
    state.reaction.practiceMs !== null;
  if (!dirty) return;
  event.preventDefault();
  event.returnValue = '';
}
