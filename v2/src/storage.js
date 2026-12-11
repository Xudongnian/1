/**
 * Draft persistence. The storage object is injected so this stays testable
 * and so private-mode / quota errors never break the survey.
 */

export function readJson(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeJson(storage, key, value) {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function clearKey(storage, key) {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/**
 * Returns the persisted state object, or null when missing/expired/incompatible.
 * Draft envelope: { schemaVersion, savedAt, state }.
 */
export function readDraft(storage, key, { schemaVersion, ttl, now = Date.now() }) {
  const envelope = readJson(storage, key);
  if (!envelope || typeof envelope !== 'object') return null;
  if (envelope.schemaVersion !== schemaVersion) return null;
  if (!Number.isFinite(envelope.savedAt)) return null;
  if (ttl > 0 && now - envelope.savedAt > ttl) return null;
  if (!envelope.state || typeof envelope.state !== 'object') return null;
  return envelope.state;
}

export function writeDraft(storage, key, state, { schemaVersion, now = Date.now() }) {
  return writeJson(storage, key, {
    schemaVersion,
    savedAt: now,
    state,
  });
}
