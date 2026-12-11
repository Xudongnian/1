import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mainSource = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
const uiSource = fs.readFileSync(path.join(root, 'src', 'ui.js'), 'utf8');

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
const screens = [...html.matchAll(/data-screen="([^"]+)"/g)].map((match) => match[1]);

test('HTML ids are unique', () => {
  assert.equal(new Set(ids).size, ids.length);
});

test('all seven screens exist with distinct data-screen names', () => {
  assert.deepEqual(screens.sort(), [
    'consent',
    'done',
    'prepare',
    'results',
    'review',
    'survey',
    'test',
  ]);
});

test('every element id used by main.js exists in the HTML', () => {
  const block = mainSource.match(/const ids = \[([\s\S]*?)\];/);
  assert.ok(block, 'ids array should exist');
  const referenced = [...block[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.ok(referenced.length >= 50);
  for (const id of referenced) {
    assert.ok(ids.includes(id), `missing #${id}`);
  }
});

test('every getElementById target across src files exists', () => {
  for (const source of [mainSource, uiSource]) {
    for (const match of source.matchAll(/getElementById\('([^']+)'\)/g)) {
      assert.ok(ids.includes(match[1]), `missing #${match[1]}`);
    }
  }
});

test('every screen has a focusable h1', () => {
  const headings = [...html.matchAll(/<h1\b[^>]*>/g)].map((match) => match[0]);
  assert.equal(headings.length, 7);
  for (const heading of headings) {
    assert.match(heading, /tabindex="-1"/);
  }
});

test('stylesheet and module entry exist', () => {
  assert.match(html, /href="\.\/assets\/styles\.css"/);
  assert.match(html, /type="module" src="\.\/src\/main\.js"/);
  assert.ok(fs.existsSync(path.join(root, 'assets', 'styles.css')));
  assert.ok(fs.existsSync(path.join(root, 'src', 'main.js')));
  assert.ok(fs.existsSync(path.join(root, 'assets', 'styles.css')));
});

test('all relative ES module imports resolve to files', () => {
  const srcDir = path.join(root, 'src');
  for (const file of fs.readdirSync(srcDir).filter((name) => name.endsWith('.js'))) {
    const source = fs.readFileSync(path.join(srcDir, file), 'utf8');
    for (const match of source.matchAll(/from\s+'(\.[^']+)'/g)) {
      const target = path.resolve(srcDir, match[1]);
      assert.ok(fs.existsSync(target), `${file} -> ${match[1]}`);
    }
  }
});

test('CSS braces are balanced', () => {
  const css = fs.readFileSync(path.join(root, 'assets', 'styles.css'), 'utf8');
  let depth = 0;
  for (const character of css) {
    if (character === '{') depth += 1;
    if (character === '}') depth -= 1;
    assert.ok(depth >= 0, 'unexpected closing brace');
  }
  assert.equal(depth, 0);
});
