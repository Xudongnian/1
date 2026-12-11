/**
 * Reaction-test state machine.
 *
 * Phases: idle → arming → go → scored
 *                ↘ tooEarly / timeout / idle (cancelled)
 *
 * Recording uses `pointerdown` (not `click`) so holding the pointer through the
 * colour change cannot produce a near-zero result. The module only owns timing;
 * all rendering and counting lives in main.js.
 */
export function createReactionTest({ config, stage, onPhase, onTrial, onCount }) {
  let phase = 'idle';
  let mode = 'test';
  let armTimer = 0;
  let goTimer = 0;
  let goStart = 0;

  function stopTimers() {
    window.clearTimeout(armTimer);
    window.clearTimeout(goTimer);
    armTimer = 0;
    goTimer = 0;
  }

  function notify(nextPhase, detail = {}) {
    phase = nextPhase;
    stage.dataset.phase = nextPhase;
    onPhase?.(nextPhase, { mode, ...detail });
  }

  function start(nextMode = 'test') {
    if (phase === 'arming' || phase === 'go') return false;
    stopTimers();
    mode = nextMode;
    notify('arming', { mode });
    stage.focus({ preventScroll: true });

    const span = Math.max(0, config.maxDelay - config.minDelay);
    const delay = config.minDelay + Math.random() * span;
    armTimer = window.setTimeout(() => {
      if (phase !== 'arming') return;
      goStart = performance.now();
      notify('go', { mode });
      goTimer = window.setTimeout(() => {
        if (phase !== 'go') return;
        onCount?.('timeout', mode);
        notify('timeout', { mode });
      }, config.timeout);
    }, delay);
    return true;
  }

  function press() {
    if (phase === 'arming') {
      stopTimers();
      onCount?.('falseStart', mode);
      notify('tooEarly', { mode });
      return;
    }
    if (phase !== 'go') return;

    const ms = Math.max(0, Math.round(performance.now() - goStart));
    stopTimers();
    onTrial?.({ ms, mode, at: new Date().toISOString() });
    notify('scored', { mode, ms });
  }

  function cancel(reason = 'manual') {
    if (phase !== 'arming' && phase !== 'go') return false;
    stopTimers();
    onCount?.(reason === 'hidden' ? 'hidden' : 'cancel', mode);
    notify('idle', { mode, reason });
    return true;
  }

  function reset(reason = 'reset') {
    stopTimers();
    notify('idle', { mode, reason });
  }

  function handlePointerDown(event) {
    if (phase !== 'arming' && phase !== 'go') return;
    event.preventDefault();
    press();
  }

  function handleKeyDown(event) {
    if (event.repeat) return;
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (phase !== 'arming' && phase !== 'go') return;
    event.preventDefault();
    press();
  }

  function handleContextMenu(event) {
    event.preventDefault();
  }

  function handleVisibility() {
    if (document.hidden && (phase === 'arming' || phase === 'go')) {
      cancel('hidden');
    }
  }

  stage.addEventListener('pointerdown', handlePointerDown);
  stage.addEventListener('keydown', handleKeyDown);
  stage.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('visibilitychange', handleVisibility);

  return {
    start,
    press,
    cancel,
    reset,
    getPhase: () => phase,
    getMode: () => mode,
    destroy() {
      stopTimers();
      stage.removeEventListener('pointerdown', handlePointerDown);
      stage.removeEventListener('keydown', handleKeyDown);
      stage.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('visibilitychange', handleVisibility);
    },
  };
}
