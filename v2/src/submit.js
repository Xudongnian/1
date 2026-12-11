/**
 * web3forms transport, kept separate from the DOM so it can be tested with a
 * stub fetch. No automatic retry: retrying is the user's choice, and the payload
 * carries a sessionId so duplicate rows can be recognised.
 */
export async function postSubmission(
  payload,
  { endpoint, timeoutMs = 20000, fetchImpl = globalThis.fetch } = {},
) {
  if (!endpoint) throw new Error('提交地址未配置');
  if (typeof fetchImpl !== 'function') throw new Error('当前浏览器不支持网络提交');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (!response.ok) {
      throw new Error(data?.message || `HTTP ${response.status}`);
    }
    if (!data || data.success !== true) {
      throw new Error(data?.message || '提交未成功，请稍后重试');
    }
    return data;
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('请求超时，请检查网络后重试');
    }
    if (error instanceof TypeError) {
      throw new Error('网络连接失败，请检查网络后重试');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
