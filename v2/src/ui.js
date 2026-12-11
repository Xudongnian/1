/** Tiny DOM/UI helpers shared by the page modules. */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[character],
  );
}

export function prefersReducedMotion() {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function uid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (globalThis.crypto?.getRandomValues) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function announce(message) {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  // A short delay makes repeated messages audible to screen readers.
  window.setTimeout(() => {
    live.textContent = message;
  }, 40);
}

export function showScreen(screen, { focus = true } = {}) {
  if (!screen) return;
  for (const element of $$('.screen')) {
    element.hidden = element !== screen;
  }
  document.body.dataset.screen = screen.dataset.screen || '';
  scrollToTop();

  if (focus) {
    const heading = screen.querySelector('h1');
    if (heading) {
      heading.focus({ preventScroll: true });
    }
  }
}

export function setSaveState(text, { busy = false } = {}) {
  const element = document.getElementById('saveState');
  if (!element) return;
  element.textContent = text;
  element.classList.toggle('is-saving', busy);
}

const CIRCUMFERENCE = 2 * Math.PI * 52;

export function setRing(percent) {
  const value = clamp(Number(percent) || 0, 0, 100);
  const circle = document.getElementById('ringValue');
  if (circle) {
    circle.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - value / 100));
  }
  const label = document.getElementById('ringPercent');
  if (label) label.textContent = String(Math.round(value));
  const ring = document.getElementById('progressRing');
  if (ring) ring.setAttribute('aria-label', `问卷完成度 ${Math.round(value)}%`);
}

let toastTimer = null;

export function toast(message, { tone = '', duration = 2600 } = {}) {
  const element = document.getElementById('toast');
  if (!element) return;
  element.textContent = message;
  element.className = `toast${tone ? ` toast--${tone}` : ''}`;
  void element.offsetWidth;
  element.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    element.classList.remove('is-visible');
  }, duration);
}

export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* fall through to the legacy path */
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '0';
  textarea.style.width = '1px';
  textarea.style.height = '1px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let ok = false;
  try {
    ok = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    ok = false;
  }
  textarea.remove();
  return ok;
}

export function downloadJson(filename, text) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
