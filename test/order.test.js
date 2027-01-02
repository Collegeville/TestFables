'use strict';
// Order questions say "All these tests pass when run together, top to bottom". The bank stores the
// choices shuffled, so this draws each question with game.js and runs its tests in the order drawn
// (issue #37).
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runAll } = require('../tools/build-bank.js');
const { loadBank } = require('../tools/build-site.js');

// A small stand-in for the page: enough for game.js to draw a question and for a click.
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; }
  append(...nodes) { this.children.push(...nodes); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(type, f) { this[`on${type}`] = f; }
  all(tag) { return this.children.flatMap((c) => (c instanceof Element ? [...(c.tag === tag ? [c] : []), ...c.all(tag)] : [])); }
  get textContent() { return this.children.map((c) => (c instanceof Element ? c.textContent : String(c))).join(''); }
}

let game;
vm.runInNewContext(readFileSync(join(__dirname, '..', 'game.js'), 'utf8'), {
  window: { TESTFABLES_BANK: {} },
  document: { createElement: (tag) => new Element(tag) },
  Fables: { start: (g) => { game = g; } },
});

const bank = loadBank();
const orderQuestions = [...bank.daily.flatMap((d) => d.parts ?? [d]), ...bank.unlimited].filter((q) => q.kind === 'alone');

function draw(q) {
  const area = new Element('div');
  const taps = [];
  game.render(q, area, { answers: [], done: false, submit: (i) => taps.push(i) });
  return { buttons: area.all('button'), taps };
}

test('Order questions: the tests pass in the order the player sees them', () => {
  assert.ok(orderQuestions.length > 0);
  for (const q of orderQuestions) {
    const tests = draw(q).buttons.map((b) => ({ name: b.attrs['aria-label'], code: b.textContent }));
    assert.equal(tests.length, q.context.tests.length, q.id);
    const { shown } = runAll([{ key: 'shown', impl: q.context.code.join('\n'), setup: q.context.setup.join('\n'), tests, mode: 'suite' }]);
    for (const [name, result] of Object.entries(shown)) assert.equal(result, 'pass', `${q.id}: ${name}`);
  }
});

test('Order questions: tapping a test submits its stored number, so the answer still matches', () => {
  for (const q of orderQuestions) {
    const { buttons, taps } = draw(q);
    for (const b of buttons) b.onclick();
    assert.deepEqual(taps.map((i) => q.choices[i].test), buttons.map((b) => b.attrs['aria-label']), q.id);
    assert.equal(taps.filter((i) => game.check(q, i).correct).length, 1, q.id);
  }
});
