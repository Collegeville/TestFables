// TestFables scenarios: a small function, realistic bugs ("mutants"), and a test suite with a
// designed weakness. The builder (tools/build-bank.js) runs every test against the correct code
// and every mutant with tools/runner.py, and drops nothing on trust: each question's answer must
// hold when run.
//
//   impl      the correct code, as lines
//   mutants   [{ id, line, text }] a planted bug: line `line` replaced by `text`
//   tests     [{ name, lines }] the suite shown to the player
//   setup     lines of module-level state the tests share (for order puzzles), optional
//   gap       { inputs: [call arguments], answer, mutant } an untested input that exposes a bug
//   useless   the name of a test that passes even when the code is broken
//   escapes   the id of the one mutant the suite misses
//   strongest { candidates: [{ name, lines }] } tests for the same behavior; the builder finds
//             the one that catches the most mutants
//   alone     the name of the test that fails when run on its own
//   trust     { verdict: 'yes' | 'no', reason } the honest answer to "trust this green run?"
//
// concept: expected (what a test asserts), edges (edge cases), cannot-fail (tests that cannot
// fail), independence (order and shared state). level 1 to 3.

'use strict';

const S = [];
const add = (s) => S.push(s);
const L = (...ls) => ls;
const test = (name, ...lines) => ({ name, lines: [`def ${name}():`, ...lines.map((l) => `    ${l}`)] });

add({
  key: 'average', concept: 'edges', level: 1,
  make: (r) => {
    const fn = r.pick(['average', 'mean', 'avg_score']);
    return {
      title: `${fn}(values) returns the average of a list of numbers, or 0 for an empty list.`,
      fn,
      impl: L(`def ${fn}(values):`, '    if not values:', '        return 0', '    return sum(values) / len(values)'),
      mutants: [
        { id: 'none-check', line: 1, text: '    if values is None:' },
        { id: 'int-div', line: 3, text: '    return sum(values) // len(values)' },
        { id: 'off-by-one', line: 3, text: '    return sum(values) / (len(values) + 1)' },
      ],
      tests: [
        test('test_two_values', `assert ${fn}([2, 4]) == 3`),
        test('test_it_runs', `${fn}([1, 2, 3])`),
        test('test_halves', `assert ${fn}([1, 2]) == 1.5`),
      ],
      gap: { inputs: ['[]', '[2, 4]', '[5]', '[10, 20]'], answer: 0, mutant: 'none-check' },
      useless: 'test_it_runs',
      escapes: 'none-check',
      trust: { verdict: 'no', reason: 'edge' },
      moral: 'Ask what the empty case does before anyone else has to.',
    };
  },
});

add({
  key: 'boundary', concept: 'edges', level: 1,
  make: (r) => {
    const [fn, age, what] = r.pick([['is_adult', 18, 'an adult'], ['can_drive', 16, 'old enough to drive'], ['can_rent_car', 25, 'old enough to rent a car']]);
    return {
      title: `${fn}(age) says whether someone aged ${age} or older is ${what}.`,
      fn,
      impl: L(`def ${fn}(age):`, `    return age >= ${age}`),
      mutants: [
        { id: 'strict', line: 1, text: `    return age > ${age}` },
        { id: 'too-high', line: 1, text: `    return age >= ${age + 3}` },
        { id: 'any-age', line: 1, text: '    return age > 0' },
      ],
      tests: [
        test('test_older', `assert ${fn}(${age + 12}) is True`),
        test('test_child', `assert ${fn}(${Math.max(2, age - 10)}) is False`),
        test('test_just_over', `assert ${fn}(${age + 2}) is True`),
      ],
      gap: { inputs: [`${age}`, `${age + 12}`, `${Math.max(2, age - 10)}`, `${age + 40}`], answer: 0, mutant: 'strict' },
      escapes: 'strict',
      trust: { verdict: 'no', reason: 'edge' },
      moral: 'The exact boundary is the case most likely to be wrong and least likely to be tested.',
    };
  },
});

add({
  key: 'largest', concept: 'edges', level: 2,
  make: (r) => {
    const fn = r.pick(['largest', 'max_of', 'top_value']);
    return {
      title: `${fn}(values) returns the biggest number in a non-empty list.`,
      fn,
      impl: L(`def ${fn}(values):`, '    best = values[0]', '    for v in values:', '        if v > best:', '            best = v', '    return best'),
      mutants: [
        { id: 'start-zero', line: 1, text: '    best = 0' },
        { id: 'skip-last', line: 2, text: '    for v in values[:-1]:' },
        { id: 'smallest', line: 3, text: '        if v < best:' },
      ],
      tests: [
        test('test_middle', `assert ${fn}([1, 5, 3]) == 5`),
        test('test_last', `assert ${fn}([2, 9]) == 9`),
        test('test_returns_number', `assert isinstance(${fn}([4, 1]), int)`),
      ],
      gap: { inputs: ['[-4, -2]', '[1, 5, 3]', '[7]', '[3, 8, 1]'], answer: 0, mutant: 'start-zero' },
      useless: 'test_returns_number',
      escapes: 'start-zero',
      trust: { verdict: 'no', reason: 'edge' },
      moral: 'Negative numbers are where "start at zero" quietly breaks.',
    };
  },
});

add({
  key: 'word-count', concept: 'expected', level: 2,
  make: (r) => {
    const fn = r.pick(['count_words', 'word_count', 'num_words', 'words_in']);
    return {
      title: `${fn}(text) counts the words in a line of text; extra spaces don't make extra words.`,
      fn,
      impl: L(`def ${fn}(text):`, '    return len(text.split())'),
      mutants: [
        { id: 'split-space', line: 1, text: '    return len(text.split(" "))' },
        { id: 'count-spaces', line: 1, text: '    return text.count(" ") + 1' },
        { id: 'split-comma', line: 1, text: '    return len(text.split(","))' },
      ],
      tests: [test('test_three', `assert ${fn}("a b c") == 3`)],
      strongest: {
        candidates: [
          test('test_three', `assert ${fn}("a b c") == 3`),
          test('test_double_space', `assert ${fn}("a  b") == 2`),
          test('test_one_word', `assert ${fn}("hello") == 1`),
        ],
      },
      moral: 'A good test is one a wrong version would fail.',
    };
  },
});

add({
  key: 'grade', concept: 'expected', level: 3,
  make: (r) => {
    const fn = r.pick(['letter_grade', 'grade', 'to_letter', 'score_band']);
    return {
      title: `${fn}(score) gives A for 90 or more, B for 80 or more, otherwise C.`,
      fn,
      impl: L(`def ${fn}(score):`, '    if score >= 90:', '        return "A"', '    if score >= 80:', '        return "B"', '    return "C"'),
      mutants: [
        { id: 'strict-a', line: 1, text: '    if score > 90:' },
        { id: 'strict-b', line: 3, text: '    if score > 80:' },
        { id: 'wrong-b', line: 3, text: '    if score >= 85:' },
      ],
      tests: [test('test_high', `assert ${fn}(95) == "A"`)],
      strongest: {
        candidates: [
          test('test_high', `assert ${fn}(95) == "A"`),
          test('test_boundaries', `assert ${fn}(90) == "A"`, `assert ${fn}(80) == "B"`),
          test('test_low', `assert ${fn}(50) == "C"`),
          test('test_middle', `assert ${fn}(85) == "B"`),
        ],
      },
      moral: 'Tests at the boundaries catch more bugs than tests in the comfortable middle.',
    };
  },
});

add({
  key: 'discount', concept: 'cannot-fail', level: 2,
  make: (r) => {
    const fn = r.pick(['discount', 'sale_price', 'price_after']);
    const flavor = r.pick(['self', 'not-none', 'type']);
    const useless = {
      self: test('test_formula', `assert ${fn}(100, 20) == ${fn}(100, 20)`),
      'not-none': test('test_gives_result', `assert ${fn}(100, 20) is not None`),
      type: test('test_is_number', `assert isinstance(${fn}(100, 20), float)`),
    }[flavor];
    return {
      title: `${fn}(price, percent) takes percent off a price.`,
      fn,
      impl: L(`def ${fn}(price, percent):`, '    return price * (100 - percent) / 100'),
      mutants: [
        { id: 'keeps-discount', line: 1, text: '    return price * percent / 100' },
        { id: 'subtracts', line: 1, text: '    return float(price - percent)' },
        { id: 'adds', line: 1, text: '    return price * (100 + percent) / 100' },
      ],
      tests: [test('test_quarter_off', `assert ${fn}(80, 25) == 60`), useless, test('test_half_off', `assert ${fn}(30, 50) == 15`)],
      useless: useless.name,
      moral: 'A test that cannot fail cannot tell you anything.',
    };
  },
});

add({
  key: 'normalize-email', concept: 'edges', level: 3,
  make: (r) => {
    const fn = r.pick(['normalize_email', 'clean_email', 'tidy_address']);
    const who = r.pick(['ann', 'raj', 'li', 'sam']);
    return {
      title: `${fn}(email) removes stray spaces and makes the address lowercase.`,
      fn,
      impl: L(`def ${fn}(email):`, '    return email.strip().lower()'),
      mutants: [
        { id: 'no-lower', line: 1, text: '    return email.strip()' },
        { id: 'no-strip', line: 1, text: '    return email.lower()' },
        { id: 'left-only', line: 1, text: '    return email.lstrip().lower()' },
      ],
      tests: [
        test('test_plain', `assert ${fn}("${who}@x.org") == "${who}@x.org"`),
        test('test_spaces', `assert ${fn}("  ${who}@x.org  ") == "${who}@x.org"`),
      ],
      gap: { inputs: [`"${who.toUpperCase()}@X.org"`, `"${who}@x.org"`, `"  ${who}@x.org  "`, `"${who}.b@x.org"`], answer: 0, mutant: 'no-lower' },
      escapes: 'no-lower',
      trust: { verdict: 'no', reason: 'edge' },
      moral: 'Test the input people actually type, capitals and all.',
    };
  },
});

add({
  key: 'safe-divide', concept: 'edges', level: 1,
  make: (r) => {
    const fn = r.pick(['safe_divide', 'ratio', 'share']);
    return {
      title: `${fn}(a, b) divides a by b, and returns None when b is 0.`,
      fn,
      impl: L(`def ${fn}(a, b):`, '    if b == 0:', '        return None', '    return a / b'),
      mutants: [
        { id: 'no-guard', line: 1, text: '    if b is None:' },
        { id: 'flipped', line: 3, text: '    return b / a' },
        { id: 'int-div', line: 3, text: '    return a // b' },
      ],
      tests: [test('test_six_by_three', `assert ${fn}(6, 3) == 2`), test('test_fraction', `assert ${fn}(1, 4) == 0.25`)],
      gap: { inputs: ['5, 0', '6, 3', '1, 4', '9, 3'], answer: 0, mutant: 'no-guard' },
      escapes: 'no-guard',
      trust: { verdict: 'no', reason: 'edge' },
      moral: 'If the code promises to handle zero, a test should hand it zero.',
    };
  },
});

add({
  key: 'is-even-strong', concept: 'expected', level: 2,
  make: (r) => {
    const fn = r.pick(['is_even', 'even', 'divisible_by_two']);
    return {
      title: `${fn}(n) says whether a whole number is even.`,
      fn,
      impl: L(`def ${fn}(n):`, '    return n % 2 == 0'),
      mutants: [
        { id: 'odd', line: 1, text: '    return n % 2 == 1' },
        { id: 'positive', line: 1, text: '    return n > 0' },
        { id: 'by-four', line: 1, text: '    return n % 4 == 0' },
      ],
      tests: [
        test('test_two', `assert ${fn}(2) is True`),
        test('test_three', `assert ${fn}(3) is False`),
        test('test_zero', `assert ${fn}(0) is True`),
        test('test_negative', `assert ${fn}(-6) is True`),
      ],
      trust: { verdict: 'yes', reason: 'strong' },
      moral: 'Trust grows with tests that check real answers, including the awkward ones.',
    };
  },
});

add({
  key: 'only-runs', concept: 'expected', level: 2,
  make: (r) => {
    const fn = r.pick(['clean_names', 'tidy_names', 'strip_names']);
    return {
      title: `${fn}(names) returns the names with spaces trimmed from each end.`,
      fn,
      impl: L(`def ${fn}(names):`, '    return [n.strip() for n in names]'),
      mutants: [
        { id: 'unchanged', line: 1, text: '    return list(names)' },
        { id: 'first-only', line: 1, text: '    return [names[0].strip()] + names[1:]' },
        { id: 'upper', line: 1, text: '    return [n.strip().upper() for n in names]' },
      ],
      tests: [
        test('test_runs', `${fn}([" ann ", "bo"])`),
        test('test_no_crash_empty', `${fn}([])`),
        test('test_returns_list', `assert type(${fn}(["x"])) == list`),
      ],
      trust: { verdict: 'no', reason: 'no-assert' },
      moral: 'Running without a crash is the lowest bar a test can set.',
    };
  },
});

add({
  key: 'shared-cart', concept: 'independence', level: 2,
  make: (r) => {
    const [state, addFn, item1, item2] = r.pick([['cart', 'add_item', 'pen', 'ink'], ['queue', 'enqueue', 'job1', 'job2'], ['scores', 'record', '7', '9'], ['log', 'write_line', 'start', 'stop'], ['guests', 'invite', 'ann', 'bo']]);
    const q = (x) => (isNaN(Number(x)) ? `"${x}"` : x);
    return {
      title: `${addFn}(x) adds x to a shared list called ${state}; the tests share it too.`,
      fn: addFn,
      setup: L(`${state} = []`),
      impl: L(`def ${addFn}(x):`, `    ${state}.append(x)`, `    return len(${state})`),
      tests: [
        test('test_starts_empty', `assert ${state} == []`),
        test('test_first', `assert ${addFn}(${q(item1)}) == 1`),
        test('test_second', `assert ${addFn}(${q(item2)}) == 2`),
      ],
      alone: 'test_second',
      trust: { verdict: 'no', reason: 'shared' },
      moral: 'A test that needs another test to run first is two tests pretending to be one.',
    };
  },
});

add({
  key: 'shared-counter', concept: 'independence', level: 3,
  make: (r) => {
    const [state, fn, who] = r.pick([['visits', 'log_visit', 'ann'], ['counts', 'tally', 'red'], ['seen', 'mark', 'id7'], ['votes', 'vote_for', 'oak'], ['hits', 'hit', 'home']]);
    return {
      title: `${fn}(name) counts how many times each name is seen, in a shared dictionary ${state}.`,
      fn,
      setup: L(`${state} = {}`),
      impl: L(`def ${fn}(name):`, `    ${state}[name] = ${state}.get(name, 0) + 1`, `    return ${state}[name]`),
      tests: [
        test('test_new_name', `assert ${fn}("${who}") == 1`),
        test('test_other_name', `assert ${fn}("zed") == 1`),
        test('test_again', `assert ${fn}("${who}") == 2`),
      ],
      alone: 'test_again',
      trust: { verdict: 'no', reason: 'shared' },
      moral: 'Each test should set up what it needs, so it passes alone and in any order.',
    };
  },
});

add({
  key: 'clamp', concept: 'expected', level: 3,
  make: (r) => {
    const fn = r.pick(['clamp', 'limit', 'keep_between', 'bound']);
    return {
      title: `${fn}(x, lo, hi) returns x, but never less than lo or more than hi.`,
      fn,
      impl: L(`def ${fn}(x, lo, hi):`, '    if x < lo:', '        return lo', '    if x > hi:', '        return hi', '    return x'),
      mutants: [
        { id: 'low-gives-hi', line: 2, text: '        return hi' },
        { id: 'compare-lo', line: 3, text: '    if x > lo:' },
        { id: 'high-gives-lo', line: 4, text: '        return lo' },
      ],
      tests: [test('test_inside', `assert ${fn}(5, 0, 10) == 5`)],
      strongest: {
        candidates: [
          test('test_inside', `assert ${fn}(5, 0, 10) == 5`),
          test('test_below', `assert ${fn}(-3, 0, 10) == 0`),
          test('test_both_ends', `assert ${fn}(-3, 0, 10) == 0`, `assert ${fn}(15, 0, 10) == 10`),
        ],
      },
      moral: 'Each branch in the code deserves a test that walks through it.',
    };
  },
});

add({
  key: 'shared-settings', concept: 'independence', level: 3,
  make: (r) => {
    const [key, start, next] = r.pick([['theme', 'light', 'dark'], ['units', 'metric', 'imperial'], ['language', 'en', 'fr']]);
    const fn = `set_${key}`;
    return {
      title: `${fn}(value) changes the ${key} in a shared settings dictionary that starts as "${start}".`,
      fn,
      setup: L(`settings = {"${key}": "${start}"}`),
      impl: L(`def ${fn}(value):`, `    settings["${key}"] = value`),
      tests: [
        test('test_default', `assert settings["${key}"] == "${start}"`),
        test('test_change', `${fn}("${next}")`, `assert settings["${key}"] == "${next}"`),
        test('test_kept', `assert settings["${key}"] == "${next}"`),
      ],
      alone: 'test_kept',
      trust: { verdict: 'no', reason: 'shared' },
      moral: 'If a test only passes after another one, the suite is hiding a dependency.',
    };
  },
});

module.exports = { SCENARIOS: S };
