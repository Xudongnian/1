import test from 'node:test';
import assert from 'node:assert/strict';
import { postSubmission } from '../src/submit.js';

function okResponse(data = { success: true }) {
  return {
    ok: true,
    status: 200,
    json: async () => data,
  };
}

test('successful submission sends JSON to the endpoint and returns the body', async () => {
  let captured = null;
  const fetchImpl = async (url, options) => {
    captured = { url, options, body: JSON.parse(options.body) };
    return okResponse({ success: true, message: 'ok' });
  };

  const result = await postSubmission(
    { access_key: 'key', grade: '高一' },
    { endpoint: 'https://example.test/submit', fetchImpl, timeoutMs: 1000 },
  );

  assert.equal(result.success, true);
  assert.equal(captured.url, 'https://example.test/submit');
  assert.equal(captured.options.method, 'POST');
  assert.equal(captured.options.headers['Content-Type'], 'application/json');
  assert.equal(captured.body.access_key, 'key');
  assert.equal(captured.body.grade, '高一');
});

test('success:false is treated as a failure', async () => {
  const fetchImpl = async () =>
    okResponse({ success: false, message: 'spam detected' });

  await assert.rejects(
    postSubmission({}, { endpoint: 'x', fetchImpl }),
    /spam detected/,
  );
});

test('non-2xx responses surface the server message', async () => {
  const fetchImpl = async () => ({
    ok: false,
    status: 429,
    json: async () => ({ success: false, message: 'too many requests' }),
  });

  await assert.rejects(
    postSubmission({}, { endpoint: 'x', fetchImpl }),
    /too many requests/,
  );
});

test('network TypeError becomes a friendly message', async () => {
  const fetchImpl = async () => {
    throw new TypeError('fetch failed');
  };
  await assert.rejects(
    postSubmission({}, { endpoint: 'x', fetchImpl }),
    /网络连接失败/,
  );
});

test('abort/timeout becomes a friendly message', async () => {
  const fetchImpl = (url, options) =>
    new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      });
    });

  await assert.rejects(
    postSubmission({}, { endpoint: 'x', fetchImpl, timeoutMs: 10 }),
    /请求超时/,
  );
});

test('missing endpoint or fetch is rejected before sending', async () => {
  await assert.rejects(postSubmission({}, { endpoint: '' }), /提交地址未配置/);
  await assert.rejects(
    postSubmission({}, { endpoint: 'x', fetchImpl: null }),
    /不支持网络提交/,
  );
});
