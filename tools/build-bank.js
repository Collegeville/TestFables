#!/usr/bin/env node
// Builds the TestFables puzzle bank: node tools/build-bank.js
//
// Every question is checked by running tests (tools/runner.py), never asserted:
//   gap        the chosen input exposes a bug the suite misses; the other inputs are already
//              tested or give the same answer with the bug
//   useless    the chosen test passes on the correct code and on every bug; every other test
//              catches at least one bug
//   escapes    exactly the chosen bug passes the whole suite; every other bug fails a test
//   strongest  the chosen test catches more bugs than any other candidate
//   alone      the suite passes in order, and the chosen test (only) fails when run on its own
//   trust      "don't trust it" exactly when some bug passes the suite or some test fails alone
// A scenario whose claim does not hold stops the build with an error.

'use strict';
const { execFileSync } = require('node:child_process');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const Fables = require('../fables-core/fables.js');
const { SCENARIOS } = require('./scenarios.js');
const { POOLS } = require('./pools/index.js');

const SEED = 'testfables-v1';
const FIRST_MONDAY = '2026-11-23';
const WEEKS = 4;
const ROOT = join(__dirname, '..');

function rng(seedText) {
  let h = 1779033703 ^ seedText.length;
  for (let i = 0; i < seedText.length; i++) {
    h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const shuffle = (arr) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { next, int, shuffle, pick: (arr) => arr[int(0, arr.length - 1)] };
}

// ---------- running tests
const CACHE = new Map();
function runAll(jobs) {
  const keyOf = (j) => JSON.stringify({ ...j, key: undefined });
  const todo = jobs.filter((j) => !CACHE.has(keyOf(j)));
  if (todo.length) {
    const out = JSON.parse(execFileSync('python3', ['-I', join(__dirname, 'runner.py')], { input: JSON.stringify(todo), maxBuffer: 1 << 26 }));
    for (const j of todo) CACHE.set(keyOf(j), out[j.key]);
  }
  return Object.fromEntries(jobs.map((j) => [j.key, CACHE.get(keyOf(j))]));
}

const code = (lines) => lines.join('\n');
const mutate = (spec, m) => spec.impl.map((l, i) => (i === m.line ? m.text : l));
const asTests = (tests) => tests.map((t) => ({ name: t.name, code: code(t.lines) }));
const passesAll = (res) => Object.values(res).every((v) => v === 'pass');
const failed = (res) => Object.entries(res).filter(([, v]) => v !== 'pass').map(([k]) => k);
// A call's result as a reader would say it: the runner reports a crash as "error:Name".
const said = (v) => (String(v).startsWith('error:') ? `an error (${String(v).slice(6)})` : v);
const shownLine = (spec, m) => `Line ${m.line + 1}: ${m.text.trim()}`;

// Everything one scenario needs measured: the suite on the correct code, on each mutant, each
// test alone, the strongest-test candidates on each mutant, and the gap inputs.
function measure(spec) {
  const setup = code(spec.setup ?? []);
  const jobs = [
    { key: 'correct', impl: code(spec.impl), setup, tests: asTests(spec.tests), mode: 'suite' },
    { key: 'alone', impl: code(spec.impl), setup, tests: asTests(spec.tests), mode: 'alone' },
    ...(spec.mutants ?? []).map((m) => ({ key: `m:${m.id}`, impl: code(mutate(spec, m)), setup, tests: asTests(spec.tests), mode: 'suite' })),
  ];
  if (spec.strongest) {
    jobs.push({ key: 'cand:correct', impl: code(spec.impl), setup, tests: asTests(spec.strongest.candidates), mode: 'alone' });
    for (const m of spec.mutants) jobs.push({ key: `cand:${m.id}`, impl: code(mutate(spec, m)), setup, tests: asTests(spec.strongest.candidates), mode: 'alone' });
  }
  if (spec.gap) {
    const calls = spec.gap.inputs.map((i) => `${spec.fn}(${i})`);
    jobs.push({ key: 'gap:correct', impl: code(spec.impl), calls, mode: 'call' });
    const m = spec.mutants.find((x) => x.id === spec.gap.mutant);
    jobs.push({ key: 'gap:mutant', impl: code(mutate(spec, m)), calls, mode: 'call' });
  }
  return runAll(jobs.map((j) => ({ ...j, setup: j.setup ?? '' })));
}

// ---------- questions (each returns a question, or throws if its claim does not hold)

const context = (spec, extra = {}) => ({ title: spec.title, code: spec.impl, tests: spec.tests, ...extra });
const fail = (spec, msg) => { throw new Error(`${spec.fn}: ${msg}`); };

const Q = {
  gap(spec, res, r) {
    if (!passesAll(res.correct)) fail(spec, 'suite fails on the correct code');
    if (!passesAll(res[`m:${spec.gap.mutant}`])) fail(spec, 'the gap bug is already caught by the suite');
    const testText = spec.tests.map((t) => code(t.lines)).join('\n');
    const calls = spec.gap.inputs.map((i) => `${spec.fn}(${i})`);
    const exposes = calls.map((c, i) => res['gap:correct'][i] !== res['gap:mutant'][i]);
    const tested = calls.map((c) => testText.includes(c));
    const good = calls.map((c, i) => exposes[i] && !tested[i]);
    if (!good[spec.gap.answer] || good.filter(Boolean).length !== 1) fail(spec, `gap inputs: exposes ${exposes}, tested ${tested}`);
    const order = r.shuffle(calls.map((_, i) => i));
    const m = spec.mutants.find((x) => x.id === spec.gap.mutant);
    const a = spec.gap.answer;
    return {
      kind: 'gap', label: 'Gap', prompt: 'These tests pass. Which call, added as a test, would catch a bug they miss?', context: context(spec),
      choices: order.map((i) => ({ label: calls[i] })), answer: order.indexOf(a),
      explanation: `Suppose line ${m.line + 1} had a likely bug: \`${m.text.trim()}\` instead of \`${spec.impl[m.line].trim()}\`. Every test would still pass, but ${calls[a]} would give ${said(res['gap:mutant'][a])} instead of ${said(res['gap:correct'][a])}. The other calls are already tested or give the same answer either way.`,
    };
  },

  useless(spec, res, r) {
    const target = spec.useless;
    const mutants = spec.mutants.map((m) => ({ m, res: res[`m:${m.id}`] }));
    if (!passesAll(res.correct)) fail(spec, 'suite fails on the correct code');
    if (mutants.some((x) => x.res[target] !== 'pass')) fail(spec, `${target} catches a bug`);
    for (const t of spec.tests) if (t.name !== target && !mutants.some((x) => x.res[t.name] !== 'pass')) fail(spec, `${t.name} also catches nothing`);
    const order = r.shuffle(spec.tests.map((_, i) => i));
    const caught = spec.tests.filter((t) => t.name !== target).map((t) => `${t.name} catches ${mutants.filter((x) => x.res[t.name] !== 'pass').map((x) => `\`${x.m.text.trim()}\``).join(' and ')}`);
    return {
      kind: 'useless', label: 'Proof', prompt: 'Which test would still pass even if the code were broken?', context: context(spec),
      choices: order.map((i) => ({ test: spec.tests[i].name, label: spec.tests[i].name })), answer: order.indexOf(spec.tests.findIndex((t) => t.name === target)),
      explanation: `${target} passed against every bug we planted (${spec.mutants.map((m) => `\`${m.text.trim()}\``).join(', ')}), so it proves nothing about the answer. In the same runs, ${caught.join('; ')}.`,
    };
  },

  escapes(spec, res, r) {
    if (!passesAll(res.correct)) fail(spec, 'suite fails on the correct code');
    const escaped = spec.mutants.filter((m) => passesAll(res[`m:${m.id}`]));
    if (escaped.length !== 1 || escaped[0].id !== spec.escapes) fail(spec, `escaping bugs: ${escaped.map((m) => m.id)}`);
    const order = r.shuffle(spec.mutants.map((_, i) => i));
    const target = spec.mutants.find((m) => m.id === spec.escapes);
    const others = spec.mutants.filter((m) => m !== target).map((m) => `\`${m.text.trim()}\` fails ${failed(res[`m:${m.id}`]).join(' and ')}`);
    return {
      kind: 'escapes', label: 'Escape', prompt: 'Each choice is one bug someone might introduce. Which one would these tests miss?', context: context(spec),
      choices: order.map((i) => ({ label: shownLine(spec, spec.mutants[i]) })), answer: order.indexOf(spec.mutants.indexOf(target)),
      explanation: `With \`${target.text.trim()}\`, every test still passes. Run against the others: ${others.join('; ')}.`,
    };
  },

  strongest(spec, res, r) {
    const cands = spec.strongest.candidates;
    if (!passesAll(res['cand:correct'])) fail(spec, 'a candidate fails on the correct code');
    const kills = cands.map((t) => spec.mutants.filter((m) => res[`cand:${m.id}`][t.name] !== 'pass').length);
    const best = Math.max(...kills);
    if (kills.filter((k) => k === best).length !== 1) fail(spec, `kills ${kills}`);
    const order = r.shuffle(cands.map((_, i) => i));
    const winner = cands[kills.indexOf(best)];
    return {
      kind: 'strongest', label: 'Strongest', prompt: `Which one test would catch the most of the likely bugs in ${spec.fn}?`, context: context(spec, { tests: [] }),
      choices: order.map((i) => ({ test: cands[i].name, label: cands[i].name, lines: cands[i].lines })), answer: order.indexOf(kills.indexOf(best)),
      explanation: `Run against ${spec.mutants.length} likely bugs (${spec.mutants.map((m) => `\`${m.text.trim()}\``).join(', ')}): ${cands.map((t, i) => `${t.name} catches ${kills[i]}`).join(', ')}. ${winner.name} catches the most.`,
    };
  },

  alone(spec, res, r) {
    if (!passesAll(res.correct)) fail(spec, 'suite fails in order');
    const lonely = failed(res.alone);
    if (lonely.length !== 1 || lonely[0] !== spec.alone) fail(spec, `fail alone: ${lonely}`);
    const order = r.shuffle(spec.tests.map((_, i) => i));
    const state = spec.setup[0].split('=')[0].trim();
    return {
      kind: 'alone', label: 'Order', prompt: 'All these tests pass when run together, top to bottom. Which one fails when run on its own?', context: context(spec, { setup: spec.setup }),
      choices: order.map((i) => ({ test: spec.tests[i].name, label: spec.tests[i].name })), answer: order.indexOf(spec.tests.findIndex((t) => t.name === spec.alone)),
      explanation: `The tests share ${state}. ${spec.alone} only passes because an earlier test already changed it; run on its own, with ${state} starting fresh, it fails (checked by running each test alone).`,
    };
  },

  trustVerdict(spec, res) {
    const escaped = (spec.mutants ?? []).filter((m) => passesAll(res[`m:${m.id}`]));
    const lonely = failed(res.alone);
    const shaky = escaped.length > 0 || lonely.length > 0;
    if (!passesAll(res.correct)) fail(spec, 'suite fails on the correct code');
    if (shaky !== (spec.trust.verdict === 'no')) fail(spec, `trust: escaped ${escaped.map((m) => m.id)}, alone ${lonely}`);
    const why = lonely.length ? `${lonely[0]} fails when run on its own.` : escaped.length ? `A planted bug, \`${escaped[0].text.trim()}\`, passes every test.` : `Every planted bug (${spec.mutants.map((m) => `\`${m.text.trim()}\``).join(', ')}) fails at least one test, and each test passes on its own.`;
    return {
      kind: 'trust', label: 'Trust', prompt: 'All the tests pass. Would you trust this green checkmark?', context: context(spec, { setup: spec.setup, green: true }),
      choices: [{ label: 'Trust it' }, { label: "Don't trust it yet" }], answer: shaky ? 1 : 0,
      explanation: `${shaky ? 'Not yet. ' : 'Yes. '}${why}`,
    };
  },

  trustReason(spec, res, r) {
    const REASONS = {
      'no-assert': 'A test only runs the code; it never checks the answer',
      edge: 'No test tries an edge case: empty, zero, a boundary, unusual input',
      tautology: 'A test compares the answer with itself, so it can never fail',
      shared: 'A test depends on another test running first',
      strong: 'Nothing: the tests check real answers, including awkward cases',
    };
    const others = Object.keys(REASONS).filter((k) => k !== spec.trust.reason);
    // Pools add reasons of their own, and leave out any other reason that is also true of the suite.
    const more = { tolerance: 'The tolerances are so wide that wrong answers pass', easy: 'The inputs are too convenient: a wrong formula gives the same answers' };
    const avoid = [...(more[spec.trust.reason] ? ['edge'] : []), ...(spec.trust.avoid ?? [])];
    Object.assign(REASONS, more);
    const keys = r.shuffle(others.filter((k) => !avoid.includes(k))).slice(0, 3).concat(spec.trust.reason);
    const order = r.shuffle(keys);
    return {
      kind: 'reason', label: 'Why', prompt: spec.trust.verdict === 'no' ? 'What is the main reason not to trust it?' : 'What makes this checkmark worth trusting?', context: context(spec, { setup: spec.setup, green: true }),
      choices: order.map((k) => ({ label: REASONS[k] })), answer: order.indexOf(spec.trust.reason),
      explanation: { 'no-assert': 'A test that only calls the function passes whatever it returns.', edge: 'Every test uses ordinary input, so a bug that only shows on the awkward input slips through.', tautology: 'Comparing a result with itself is always true.', easy: 'The inputs make a wrong formula agree with the right one, so its mistake never shows.', tolerance: 'The tolerance is wider than the mistake, so a wrong answer still counts as close enough.', shared: 'The tests share state, so one passes only because another ran before it.', strong: 'The tests pin down real answers and the awkward cases; every planted bug fails one.' }[spec.trust.reason],
    };
  },
};

// ---------- drawing

const byKey = Object.fromEntries([...SCENARIOS, ...POOLS.filter((p) => !p.ask).flatMap((p) => p.SCENARIOS)].map((s) => [s.key, s]));
const probe = (s) => s.make(rng('probe'));

function drawQuestions(key, label, kinds, seen) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const r = rng(`${SEED}:${label}:${attempt}`);
    const spec = byKey[key].make(r);
    const fp = JSON.stringify([kinds, spec.impl, spec.tests]);
    if (seen.has(fp)) continue;
    seen.add(fp);
    const res = measure(spec);
    const qs = kinds.map((k) => (k === 'trust' ? [Q.trustVerdict(spec, res), Q.trustReason(spec, res, r)] : [Q[k](spec, res, r)])).flat();
    return { spec, qs };
  }
  return null;
}

// What each weekday asks. The ramp: one obvious weakness on Monday, toward reasoning about the
// whole suite by Saturday; Sunday's capstone finds three weaknesses in one suite.
// (Sunday's draw stays in this order; build() then asks Escape before Gap.)
const DAY_KINDS = { 1: ['gap'], 2: ['useless'], 3: ['escapes'], 4: ['strongest'], 5: ['trust'], 6: ['alone'], 7: ['useless', 'gap', 'escapes'] };
const has = (spec, kind) => (kind === 'trust' ? !!spec.trust : spec[kind] != null);
const LEVEL_SCORE = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 8 };

function dayFor(level, w, seen, r, weekUsed) {
  const kinds = DAY_KINDS[level];
  const options = r.shuffle(SCENARIOS.filter((s) => kinds.every((k) => has(probe(s), k)) && !weekUsed.has(s.key)));
  for (const s of options) {
    const got = drawQuestions(s.key, `w${w}-L${level}-${s.key}`, kinds, seen);
    if (!got) continue;
    weekUsed.add(s.key);
    const parts = got.qs;
    parts[parts.length - 1].moral = got.spec.moral;
    const inputs = { level: LEVEL_SCORE[level], questions: parts.length, tests: got.spec.tests.length, codeLines: got.spec.impl.length };
    const difficulty = Fables.difficultyScore(inputs, { level: 1, questions: 0.1, tests: 0.05, codeLines: 0.02 });
    return { parts, difficulty, difficultyInputs: inputs, concept: s.concept, capstone: level === 7 };
  }
  throw new Error(`No scenario for level ${level} in week ${w + 1}`);
}

const CONCEPT_OF = { gap: 'edges', useless: 'cannot-fail', escapes: null, strongest: 'expected', alone: 'independence', trust: null };

function unlimitedPuzzles(seen) {
  const out = [];
  const plan = [['gap', 16], ['useless', 10], ['escapes', 12], ['strongest', 6], ['alone', 6], ['trust', 10]];
  for (const [kind, count] of plan) {
    const pool = SCENARIOS.filter((s) => has(probe(s), kind));
    for (let k = 0, made = 0; made < count && k < count * 4; k++) {
      const s = pool[k % pool.length];
      const got = drawQuestions(s.key, `u-${kind}-${k}`, [kind], seen);
      if (!got) continue;
      // Unlimited asks only the reason, the deeper half, so its prompt must not give the verdict away.
      const q = kind === 'trust' ? { ...got.qs[1], prompt: 'All the tests pass. What does this green checkmark hide, if anything?' } : got.qs[0];
      out.push({ ...q, concept: CONCEPT_OF[kind] ?? s.concept, level: s.level, difficulty: s.level, moral: got.spec.moral });
      made++;
    }
  }
  return out;
}

// ---------- pools: later material, a few weeks each
// A pool is tools/pools/<name>.js. Its weeks and Unlimited puzzles draw only on its own scenarios,
// so adding a pool never changes an earlier puzzle. Each question (scenario and kind) is asked once
// across a pool's weeks, no scenario appears twice in a week, and uses are spread over the scenarios.

const inPool = (pool, q) => ({ ...q, pool: pool.key, ...(pool.review && { review: true }) });

// A pool asks the questions above, or brings its own: { DAY_KINDS, KINDS, has, ask }.
const apiOf = (pool) => (pool.ask ? {
  kinds: pool.DAY_KINDS, all: pool.KINDS, has: pool.has,
  ask: (s, ks, label, options) => pool.ask(s, ks, `${SEED}:${label}`, { runAll, rng }, options),
} : {
  kinds: DAY_KINDS, all: ['gap', 'useless', 'escapes', 'strongest', 'trust', 'alone'], has: (s, kind) => has(probe(s), kind),
  ask: (s, ks, label) => {
    const { spec, qs } = drawQuestions(s.key, label, ks, new Set());
    return { qs, moral: spec.moral, size: spec.tests.length, codeLines: spec.impl.length };
  },
});

function poolWeeks(pool, firstWeek) {
  const api = apiOf(pool);
  for (let attempt = 0; attempt < 4000; attempt++) {
    const r = rng(`${SEED}:pool:${pool.key}:${attempt}`);
    const asked = new Set();
    const uses = new Map();
    const weeks = [];
    let ok = true;
    for (let w = 0; ok && w < pool.weeks; w++) {
      const used = new Set();
      const week = {};
      for (const level of [7, 6, 4, 5, 3, 2, 1]) {
        const kinds = api.kinds[level];
        const s = r.shuffle(pool.SCENARIOS.filter((x) => kinds.every((k) => api.has(x, k) && !asked.has(`${x.key}|${k}`)) && !used.has(x.key)))
          .sort((a, b) => (uses.get(a.key) ?? 0) - (uses.get(b.key) ?? 0))[0];
        if (!s) { ok = false; break; }
        used.add(s.key);
        uses.set(s.key, (uses.get(s.key) ?? 0) + 1);
        kinds.forEach((k) => asked.add(`${s.key}|${k}`));
        week[level] = s;
      }
      weeks.push(week);
    }
    if (!ok) continue;
    const daily = weeks.flatMap((week, w) => {
      const days = [1, 2, 3, 4, 5, 6, 7].map((level) => {
        const s = week[level];
        const { qs, moral, size, codeLines } = api.ask(s, api.kinds[level], `pool-${pool.key}-w${w}-L${level}`, { full: level === 5 && w % 2 === 1 });
        const parts = qs.map((q) => inPool(pool, q));
        parts[parts.length - 1].moral = moral;
        const inputs = { level: LEVEL_SCORE[level], questions: parts.length, tests: size, codeLines };
        return { parts, difficulty: Fables.difficultyScore(inputs, { level: 1, questions: 0.1, tests: 0.05, codeLines: 0.02 }), difficultyInputs: inputs, concept: pool.concept, capstone: level === 7 };
      });
      return Fables.planWeek(days, Fables.addDays(FIRST_MONDAY, 7 * (firstWeek + w))).map((day, i) => ({ ...day, level: i === 6 ? 'capstone' : i + 1 }));
    });
    return { daily, asked };
  }
  throw new Error(`${pool.key}: could not lay out ${pool.weeks} weeks`);
}

// A pool's Unlimited puzzles: every question its weeks did not ask.
function poolUnlimited(pool, asked) {
  const out = [];
  const api = apiOf(pool);
  for (const s of pool.SCENARIOS) for (const kind of api.all) {
    if (!api.has(s, kind) || asked.has(`${s.key}|${kind}`)) continue;
    const { qs, moral } = api.ask(s, [kind], `pool-${pool.key}-u-${s.key}-${kind}`);
    const q = kind === 'trust' ? { ...qs[1], prompt: 'All the tests pass. What does this green checkmark hide, if anything?' } : qs[0];
    out.push({ ...inPool(pool, q), concept: pool.concept, level: s.level ?? api.all.indexOf(kind) + 1, difficulty: s.level ?? api.all.indexOf(kind) + 1, moral });
  }
  return out.sort((a, b) => a.level - b.level);
}

function build() {
  const plan = rng(`${SEED}:plan`);
  const seen = new Set();
  const daily = [];
  for (let w = 0; w < WEEKS; w++) {
    const weekUsed = new Set();
    const capstone = dayFor(7, w, seen, rng(`${SEED}:w${w}:L7:${plan.int(0, 1e9)}`), weekUsed);
    const days = [...[1, 2, 3, 4, 5, 6].map((level) => dayFor(level, w, seen, rng(`${SEED}:w${w}:L${level}:${plan.int(0, 1e9)}`), weekUsed)), capstone];
    for (const [i, day] of Fables.planWeek(days, Fables.addDays(FIRST_MONDAY, 7 * w)).entries()) daily.push({ ...day, level: i === 6 ? 'capstone' : i + 1 });
  }
  const poolUnlimiteds = [];
  let week = WEEKS;
  for (const pool of POOLS) {
    const { daily: days, asked } = poolWeeks(pool, week);
    daily.push(...days);
    poolUnlimiteds.push(...poolUnlimited(pool, asked));
    week += pool.weeks;
  }
  // Sunday asks Escape before Gap: the Gap explanation names the bug, so asked first it would give
  // away the Escape answer. This way the player finds the bug that slips through, then the test
  // that catches it. Reordered after drawing, so every scenario and choice stays as it was.
  for (const d of daily) {
    if (!d.capstone || d.parts.map((p) => p.kind).join() !== 'useless,gap,escapes') continue;
    const { moral, ...last } = d.parts[2];
    const { moral: _, ...gap } = d.parts[1];
    // Proof's explanation says which test catches which bug, which would show the one none catch.
    const [proof, rest] = d.parts[0].explanation.split(' In the same runs, ');
    if (!rest) throw new Error(`${d.date}: Proof explanation changed shape`);
    d.parts = [{ ...d.parts[0], explanation: `${proof} Each of the other tests catches at least one of them.` }, last, { ...gap, moral }];
  }
  const numberedDaily = Fables.assignSerials(daily).map((d) => {
    const id = `tf-d-${String(d.serial).padStart(4, '0')}`;
    // A one-question day is a plain puzzle; the core shows the a, b, c steps only for several.
    if (d.parts.length === 1) {
      const { parts, ...rest } = d;
      return { id, ...rest, maxAttempts: 2, ...parts[0] };
    }
    return { id, ...d, parts: d.parts.map((p, k) => ({ id: `${id}${'abc'[k]}`, maxAttempts: ['trust', 'ready'].includes(p.kind) ? 1 : 2, ...p })) };
  });
  const order = ['expected', 'edges', 'cannot-fail', 'independence'];
  const unlimited = unlimitedPuzzles(seen).sort((a, b) => order.indexOf(a.concept) - order.indexOf(b.concept) || a.level - b.level);
  const numberedUnlimited = Fables.assignSerials([...unlimited, ...poolUnlimiteds]).map((p) => ({ id: `tf-u-${String(p.serial).padStart(4, '0')}`, maxAttempts: 2, ...p }));
  // Explanations are plain text in the game: code in them is set off with quotation marks.
  const quoted = (q) => ({ ...q, explanation: q.explanation.replace(/`([^`]*)`/g, '“$1”') });
  numberedDaily.forEach((d, i) => { numberedDaily[i] = d.parts ? { ...d, parts: d.parts.map(quoted) } : quoted(d); });
  numberedUnlimited.forEach((q, i) => { numberedUnlimited[i] = quoted(q); });
  const bank = { game: 'TestFables', seed: SEED, generator: 'build-bank.js v2', firstDay: FIRST_MONDAY, daily: numberedDaily, unlimited: numberedUnlimited };
  // Puzzle versions: compared with the bank being replaced, a puzzle whose content changed goes up one.
  const versioned = Fables.versionPuzzles(bank, committedBank());
  Fables.assertBank(versioned);
  return versioned;
}

// The bank in puzzles/bank.js now, or null before the first build.
function committedBank() {
  try {
    const sandbox = {};
    new Function('window', require('node:fs').readFileSync(join(ROOT, 'puzzles', 'bank.js'), 'utf8'))(sandbox);
    return sandbox.TESTFABLES_BANK ?? null;
  } catch {
    return null;
  }
}

module.exports = { build, runAll };

if (require.main === module) {
  const bank = build();
  writeFileSync(join(ROOT, 'puzzles', 'bank.js'), `// Generated by tools/build-bank.js. Do not edit by hand.\nwindow.TESTFABLES_BANK = ${JSON.stringify(bank, null, 1)};\n`);
  const kinds = (list) => list.reduce((m, p) => ({ ...m, [p.kind]: (m[p.kind] ?? 0) + 1 }), {});
  const dailyQs = bank.daily.flatMap((d) => d.parts ?? [d]);
  console.log(`Wrote ${bank.daily.length} daily days (${dailyQs.length} questions ${JSON.stringify(kinds(dailyQs))}) and ${bank.unlimited.length} unlimited ${JSON.stringify(kinds(bank.unlimited))}.`);
}
