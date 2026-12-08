'use strict';
// Every claim in the bank comes from running tests. These tests check the runner itself on known
// code, rebuild the bank to check the committed file, and check the published site.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, mkdtempSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const Fables = require('../fables-core/fables.js');
const { build, runAll } = require('../tools/build-bank.js');
const { buildSite, loadBank } = require('../tools/build-site.js');

const { POOLS } = require('../tools/pools/index.js');
// A version is metadata, not content: pins of published puzzles leave it out.
const unversioned = (list) => list.map(({ puzzleVersion, ...p }) => p);
const committed = loadBank();

test('the runner tells passing, failing, crashing and order-dependent tests apart', () => {
  const impl = 'def double(x):\n    return x * 2';
  const tests = [
    { name: 'test_ok', code: 'def test_ok():\n    assert double(2) == 4' },
    { name: 'test_wrong', code: 'def test_wrong():\n    assert double(2) == 5' },
    { name: 'test_crash', code: 'def test_crash():\n    double(None)' },
  ];
  const shared = [
    { name: 'test_a', code: 'def test_a():\n    box.append(1)' },
    { name: 'test_b', code: 'def test_b():\n    assert box == [1]' },
  ];
  const out = runAll([
    { key: 's', impl, setup: '', tests, mode: 'suite' },
    { key: 'together', impl: '', setup: 'box = []', tests: shared, mode: 'suite' },
    { key: 'alone', impl: '', setup: 'box = []', tests: shared, mode: 'alone' },
    { key: 'c', impl, setup: '', calls: ['double(3)', 'double(None)'], mode: 'call' },
  ]);
  assert.deepEqual(out.s, { test_ok: 'pass', test_wrong: 'fail', test_crash: 'error:TypeError' });
  assert.deepEqual(out.together, { test_a: 'pass', test_b: 'pass' });
  assert.deepEqual(out.alone, { test_a: 'pass', test_b: 'fail' });
  assert.deepEqual(out.c, ['6', 'error:TypeError']);
});

// Everything published in the first edition must stay exactly as it was, IDs and numbers included.
test('adding pools never changes a puzzle that already exists', () => {
  const v1 = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'bank-v1.json'), 'utf8'));
  assert.deepEqual(unversioned(committed.daily.slice(0, v1.daily.length)), v1.daily);
  assert.deepEqual(unversioned(committed.unlimited.slice(0, v1.unlimited.length)), v1.unlimited);
  // bank-v2 pins every pool through conditions, before the errors and bad input pool was added.
  const v2 = JSON.parse(readFileSync(join(__dirname, 'fixtures', 'bank-v2.json'), 'utf8'));
  assert.deepEqual(unversioned(committed.daily.slice(0, v2.daily.length)), v2.daily);
  assert.deepEqual(unversioned(committed.unlimited.slice(0, v2.unlimited.length)), v2.unlimited);
});

test('a pool asks each question once, in whole weeks, and is flagged if it needs review', () => {
  for (const pool of POOLS) {
    const days = committed.daily.filter((d) => (d.parts ?? [d])[0].pool === pool.key);
    assert.equal(days.length, pool.weeks * 7, pool.key);
    const qs = [...committed.daily, ...committed.unlimited].flatMap((d) => d.parts ?? [d]).filter((q) => q.pool === pool.key);
    const asked = qs.filter((q) => q.kind !== 'trust').map((q) => `${q.kind}|${q.context.title}|${q.prompt}|${q.context.tests.length}`);
    assert.equal(new Set(asked).size, asked.length, pool.key);
    if (pool.review) assert.ok(qs.every((q) => q.review), pool.key);
  }
});

test('the committed bank is what the builder makes', () => {
  assert.deepEqual(committed, JSON.parse(JSON.stringify(build())));
});

test('the bank passes the core checks, with a climbing week and a Sunday capstone', () => {
  assert.deepEqual(Fables.validateBank(committed), { ok: true, errors: [] });
  assert.equal(committed.daily.length, 28 + 7 * POOLS.reduce((n, p) => n + p.weeks, 0));
  assert.ok(committed.unlimited.length >= 60);
  for (const day of committed.daily) {
    const parts = day.parts ?? [day];
    assert.equal(parts.length, day.capstone ? 3 : ['trust', 'ready'].includes(parts[0].kind) ? 2 : 1, day.id);
    assert.ok(parts.at(-1).moral, `${day.id} has no moral`);
  }
});

test('every question is well formed', () => {
  const all = [...committed.daily.flatMap((d) => d.parts ?? [d]), ...committed.unlimited];
  for (const q of all) {
    assert.ok(q.prompt && q.explanation && (q.context.code.length || q.context.requests.length), q.id);
    assert.ok(!q.explanation.includes('`'), `${q.id} has a stray backtick`);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length, q.id);
    assert.equal(new Set(q.choices.map((c) => c.label)).size, q.choices.length, `${q.id} has duplicate choices`);
    for (const c of q.choices) if (c.test && !c.lines) assert.ok(q.context.tests.some((t) => t.name === c.test), `${q.id} points at a missing test`);
  }
});

test('answers are spread across positions', () => {
  const all = [...committed.daily.flatMap((d) => d.parts ?? [d]), ...committed.unlimited].filter((q) => q.choices.length >= 3);
  const counts = [0, 0, 0, 0];
  for (const q of all) counts[q.answer]++;
  assert.ok(counts.slice(0, 3).every((n) => n >= all.length / 8), `answer positions ${counts}`);
});

test('no scenario appears twice in the same week', () => {
  for (let w = 0; w < committed.daily.length / 7; w++) {
    const code = committed.daily.slice(w * 7, w * 7 + 7).map((d) => (d.parts ?? [d])[0].context).map((c) => c.code.slice(1).join('\n') || c.title);
    assert.equal(new Set(code).size, code.length, `week ${w + 1}`);
  }
});

test('the published site holds only daily puzzles through today', () => {
  const out = mkdtempSync(join(tmpdir(), 'tf-site-'));
  try {
    const first = committed.daily[0].date;
    const r = buildSite(Fables.addDays(first, 2), out);
    assert.equal(r.daily, 3);
    const sandbox = {};
    new Function('window', readFileSync(join(out, 'puzzles', 'bank.js'), 'utf8'))(sandbox);
    assert.equal(sandbox.TESTFABLES_BANK.daily.length, 3);
    assert.equal(sandbox.TESTFABLES_BANK.unlimited.length, committed.unlimited.length);
    for (const f of ['index.html', 'game.js', 'game.css', 'icons/icon.svg', 'fables-core/fables.js']) readFileSync(join(out, f));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the vendored core has a version', () => {
  assert.match(readFileSync(join(__dirname, '..', 'fables-core', 'VERSION'), 'utf8').trim(), /^\d+\.\d+\.\d+$/);
});
