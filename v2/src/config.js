/**
 * Global configuration for the v2 survey.
 * No build step: this file is loaded directly by the browser as an ES module.
 */
const params =
  typeof location !== 'undefined'
    ? new URLSearchParams(location.search)
    : new URLSearchParams();

const isLocalPreview =
  typeof location !== 'undefined' &&
  (['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname) ||
    /^127\./.test(location.hostname) ||
    /^10\./.test(location.hostname) ||
    /^192\.168\./.test(location.hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(location.hostname) ||
    location.hostname.endsWith('.local'));

/** `?live=1` forces a real submit even on a local/private host. */
const forceLive = params.has('live');

/** `?debug=1` (or localhost/private LAN) shows the payload and fakes a successful submit. */
export const IS_DEBUG = !forceLive && (params.has('debug') || isLocalPreview);
/** `?fast=1` shortens the reaction delays for manual QA. */
export const IS_FAST = params.has('fast');
/** `?reset=1` clears the local draft on load. */
export const IS_RESET = params.has('reset');

export const CONFIG = Object.freeze({
  version: '2.0.0',
  schemaVersion: 2,
  title: '注意力与状态研究',

  web3forms: Object.freeze({
    endpoint: 'https://api.web3forms.com/submit',
    // Public form key. It is visible to every participant, by design of web3forms.
    accessKey: '7f631bbf-2209-44ab-90c2-0105a8cf3006',
  }),

  rounds: 5,
  reaction: Object.freeze({
    minDelay: IS_FAST ? 180 : 900,
    maxDelay: IS_FAST ? 420 : 2200,
    timeout: IS_FAST ? 1400 : 3000,
    // Outside this window a trial is flagged, but still kept.
    minValid: 100,
    maxValid: 1500,
  }),

  submitTimeout: 20000,

  draft: Object.freeze({
    key: 'focus-study.v2.draft',
    ttl: 7 * 24 * 60 * 60 * 1000,
  }),

  // Optional: fill this in and it is shown in the consent details.
  contact: '',
});
