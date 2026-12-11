import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearKey,
  readDraft,
  readJson,
  writeDraft,
  writeJson,
} from '../src/storage.js';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
}

const key = 'draft';
const options = { schemaVersion: 2, ttl: 1000, now: 5000 };

test('write then read a valid draft', () => {
  const storage = new MemoryStorage();
  const state = { answers: { grade: '高一' }, step: 'survey' };
  assert.equal(writeDraft(storage, key, state, { schemaVersion: 2, now: 4500 }), true);
  assert.deepEqual(readDraft(storage, key, options), state);
});

test('expired drafts are ignored', () => {
  const storage = new MemoryStorage();
  writeDraft(storage, key, { step: 'survey' }, { schemaVersion: 2, now: 3000 });
  assert.equal(readDraft(storage, key, { ...options, now: 4500 }), null);
});

test('schema version mismatch is ignored', () => {
  const storage = new MemoryStorage();
  writeDraft(storage, key, { step: 'survey' }, { schemaVersion: 1, now: 4500 });
  assert.equal(readDraft(storage, key, options), null);
});

test('malformed JSON or missing envelope returns null', () => {
  const storage = new MemoryStorage();
  storage.setItem(key, '{not json');
  assert.equal(readJson(storage, key), null);
  assert.equal(readDraft(storage, key, options), null);
  storage.setItem(key, JSON.stringify({ schemaVersion: 2, savedAt: 4500 }));
  assert.equal(readDraft(storage, key, options), null);
});

test('a storage that throws is treated as unavailable', () => {
  const broken = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('quota');
    },
    removeItem() {
      throw new Error('denied');
    },
  };
  assert.equal(readJson(broken, key), null);
  assert.equal(writeJson(broken, key, { a: 1 }), false);
  assert.doesNotThrow(() => clearKey(broken, key));
  assert.equal(writeDraft(broken, key, {}, { schemaVersion: 2, now: 1 }), false);
});

test('clearKey removes only the requested key', () => {
  const storage = new MemoryStorage();
  storage.setItem('a', '1');
  storage.setItem('b', '2');
  clearKey(storage, 'a');
  assert.equal(storage.getItem('a'), null);
  assert.equal(storage.getItem('b'), '2');
});
