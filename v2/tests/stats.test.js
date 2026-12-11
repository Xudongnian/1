import test from 'node:test';
import assert from 'node:assert/strict';
import { displayMs, mean, median, round, stdDev, summarize } from '../src/stats.js';

test('mean / median / population SD for five trials', () => {
  const values = [300, 320, 310, 350, 330];
  assert.equal(mean(values), 322);
  assert.equal(median(values), 320);
  assert.equal(round(stdDev(values), 2), 17.2);
});

test('median handles odd and even lengths without mutating input', () => {
  const values = [3, 1, 2];
  assert.equal(median(values), 2);
  assert.deepEqual(values, [3, 1, 2]);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});

test('summarize returns aligned flags and rounded stats', () => {
  const result = summarize([300, 320, 310, 350, 330]);
  assert.equal(result.count, 5);
  assert.equal(result.avg, 322);
  assert.equal(result.median, 320);
  assert.equal(result.sd, 17.2);
  assert.equal(result.best, 300);
  assert.equal(result.worst, 350);
  assert.deepEqual(result.flags, [false, false, false, false, false]);
});

test('summarize flags anticipations and distractions without dropping them', () => {
  const result = summarize([50, 300, 2000]);
  assert.deepEqual(result.flags, [true, false, true]);
  assert.equal(result.count, 3);
  assert.equal(result.best, 50);
  assert.equal(result.worst, 2000);
});

test('empty input is reported as nulls, not NaN', () => {
  assert.equal(mean([]), null);
  assert.equal(median([]), null);
  assert.equal(stdDev([]), null);
  const result = summarize([]);
  assert.deepEqual(result, {
    count: 0,
    avg: null,
    median: null,
    sd: null,
    best: null,
    worst: null,
    flags: [],
  });
});

test('displayMs formats integers and missing values', () => {
  assert.equal(displayMs(312.4), '312');
  assert.equal(displayMs(null), '—');
  assert.equal(displayMs(Number.NaN), '—');
});
