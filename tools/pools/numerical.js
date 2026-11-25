// Pool: numerical tests. Tolerances, rounding, and inputs where arithmetic surprises people.
// Marked for review. The shapes are described in tools/scenarios.js; every claim is run.
'use strict';
const L = (...ls) => ls;
const test = (name, ...lines) => ({ name, lines: [`def ${name}():`, ...lines.map((l) => `    ${l}`)] });
const near = (expr, value, tol = '1e-9') => `assert abs(${expr} - ${value}) < ${tol}`;

const S = [];
const add = (s) => S.push({ concept: 'numerical', make: () => s.spec, ...s });

add({ key: 'num-hypotenuse', level: 2, spec: {
  title: 'hypotenuse(a, b) returns the length of the long side of a right triangle; the sign of a side does not matter.',
  fn: 'hypotenuse',
  impl: L('def hypotenuse(a, b):', '    return (a * a + b * b) ** 0.5'),
  mutants: [
    { id: 'adds', line: 1, text: '    return a + b' },
    { id: 'extra', line: 1, text: '    return (a * a + b * b + 1) ** 0.5' },
    { id: 'signed', line: 1, text: '    return (a * a + b * abs(b)) ** 0.5' },
  ],
  tests: [test('test_three_four', near('hypotenuse(3, 4)', 5)), test('test_flat', near('hypotenuse(7, 0)', 7)), test('test_about_five', near('hypotenuse(3, 4)', 5, '5'))],
  gap: { inputs: ['6, -8', '3, 4', '7, 0', '6, 8'], answer: 0, mutant: 'signed' },
  useless: 'test_about_five', escapes: 'signed', trust: { verdict: 'no', reason: 'easy' },
  moral: 'A tolerance wider than the mistake will never see it.',
} });

add({ key: 'num-percent', level: 2, spec: {
  title: 'percent_change(old, new) returns the change as a percentage of the size of the old value.',
  fn: 'percent_change',
  impl: L('def percent_change(old, new):', '    return (new - old) / abs(old) * 100'),
  mutants: [
    { id: 'no-abs', line: 1, text: '    return (new - old) / old * 100' },
    { id: 'of-new', line: 1, text: '    return (new - old) / abs(new) * 100' },
    { id: 'fraction', line: 1, text: '    return (new - old) / abs(old)' },
  ],
  tests: [test('test_rise', near('percent_change(50, 75)', 50)), test('test_same_twice', 'assert percent_change(50, 75) - percent_change(50, 75) == 0'), test('test_fall', near('percent_change(80, 60)', '(-25)'))],
  gap: { inputs: ['-50, -25', '50, 75', '80, 60', '10, 10'], answer: 0, mutant: 'no-abs' },
  useless: 'test_same_twice', escapes: 'no-abs', trust: { verdict: 'no', reason: 'easy', avoid: ['tautology'] },
  moral: 'Negative numbers turn a formula that looks right into one that is not.',
} });

add({ key: 'num-fahrenheit', level: 1, spec: {
  title: 'to_fahrenheit(c) converts a temperature from Celsius.',
  fn: 'to_fahrenheit',
  impl: L('def to_fahrenheit(c):', '    return c * 9 / 5 + 32'),
  mutants: [
    { id: 'whole', line: 1, text: '    return float(c * 9 // 5 + 32)' },
    { id: 'order', line: 1, text: '    return (c + 32) * 9 / 5' },
    { id: 'no-shift', line: 1, text: '    return c * 9 / 5' },
  ],
  tests: [test('test_boiling', near('to_fahrenheit(100)', 212)), test('test_freezing', near('to_fahrenheit(0)', 32)), test('test_is_number', 'assert isinstance(to_fahrenheit(10), (int, float))')],
  gap: { inputs: ['36.6', '100', '0', '20'], answer: 0, mutant: 'whole' },
  useless: 'test_is_number', escapes: 'whole', trust: { verdict: 'no', reason: 'easy' },
  moral: 'Round inputs make rounding bugs invisible.',
} });

add({ key: 'num-cents', level: 2, spec: {
  title: 'to_cents(amount) turns an amount in dollars into a whole number of cents.',
  fn: 'to_cents',
  impl: L('def to_cents(amount):', '    return int(round(amount * 100))'),
  mutants: [
    { id: 'cuts', line: 1, text: '    return int(amount * 100)' },
    { id: 'tens', line: 1, text: '    return int(round(amount * 10))' },
    { id: 'plus', line: 1, text: '    return int(round(amount * 100)) + 1' },
  ],
  tests: [test('test_whole_type', 'assert isinstance(to_cents(2.50), int)'), test('test_half', 'assert to_cents(2.50) == 250'), test('test_ten', 'assert to_cents(10) == 1000')],
  gap: { inputs: ['19.99', '2.50', '10', '4'], answer: 0, mutant: 'cuts' },
  useless: 'test_whole_type', escapes: 'cuts', trust: { verdict: 'no', reason: 'easy' },
  moral: '19.99 is not stored as exactly 19.99, and cutting finds out.',
} });

add({ key: 'num-relative', level: 3, spec: {
  title: 'relative_error(measured, true) returns the error as a share of the true value, or the plain error when the true value is 0. It is never negative.',
  fn: 'relative_error',
  impl: L('def relative_error(measured, true):', '    if true == 0:', '        return abs(measured)', '    return abs(measured - true) / abs(true)'),
  mutants: [
    { id: 'signed', line: 3, text: '    return abs(measured - true) / true' },
    { id: 'absolute', line: 3, text: '    return abs(measured - true)' },
    { id: 'no-guard', line: 1, text: '    if true is None:' },
  ],
  tests: [test('test_tenth', near('relative_error(11, 10)', 0.1)), test('test_within_five', near('relative_error(11, 10)', 0.1, '5')), test('test_zero_true', near('relative_error(0.5, 0)', 0.5))],
  gap: { inputs: ['-1, -2', '11, 10', '0.5, 0', '9, 3'], answer: 0, mutant: 'signed' },
  useless: 'test_within_five', escapes: 'signed', trust: { verdict: 'no', reason: 'easy' },
  moral: 'An error that comes out negative is an error in the error.',
} });

add({ key: 'num-between', level: 2, spec: {
  title: 'blend(a, b, t) returns the value a share t of the way from a to b.',
  fn: 'blend',
  impl: L('def blend(a, b, t):', '    return a + (b - a) * t'),
  mutants: [
    { id: 'backward', line: 1, text: '    return b + (a - b) * t' },
    { id: 'no-start', line: 1, text: '    return (b - a) * t' },
    { id: 'no-share', line: 1, text: '    return a + (b - a)' },
  ],
  tests: [test('test_quarter', near('blend(0, 10, 0.25)', 2.5)), test('test_in_range', 'assert 0 <= blend(0, 10, 0.25) <= 10'), test('test_half', near('blend(0, 8, 0.5)', 4))],
  gap: { inputs: ['2, 6, 0.5', '0, 10, 0.25', '0, 8, 0.5', '0, 4, 1'], answer: 0, mutant: 'no-start' },
  useless: 'test_in_range', escapes: 'no-start', trust: { verdict: 'no', reason: 'easy' },
  moral: 'A zero in every test hides every mistake that a zero cancels.',
} });

add({ key: 'num-variance', level: 3, spec: {
  title: 'variance(xs) returns the average squared distance of the numbers from their average.',
  fn: 'variance',
  impl: L('def variance(xs):', '    m = sum(xs) / len(xs)', '    return sum((x - m) ** 2 for x in xs) / len(xs)'),
  mutants: [
    { id: 'distance', line: 2, text: '    return sum(abs(x - m) for x in xs) / len(xs)' },
    { id: 'fewer', line: 2, text: '    return sum((x - m) ** 2 for x in xs) / (len(xs) - 1)' },
    { id: 'shifted', line: 2, text: '    return sum((x - m) ** 2 for x in xs) / len(xs) + 1' },
  ],
  tests: [test('test_pair', near('variance([1, 3])', 1)), test('test_equal', near('variance([4, 4])', 0)), test('test_not_negative', 'assert variance([1, 3]) >= 0')],
  gap: { inputs: ['[0, 4]', '[1, 3]', '[4, 4]', '[5, 7]'], answer: 0, mutant: 'distance' },
  useless: 'test_not_negative', escapes: 'distance', trust: { verdict: 'no', reason: 'easy' },
  moral: 'One squared is one: a poor choice for testing a square.',
} });

add({ key: 'num-total', level: 1, spec: {
  title: 'total(xs) adds up a non-empty list of numbers, fractions included.',
  fn: 'total',
  impl: L('def total(xs):', '    return sum(xs)'),
  mutants: [
    { id: 'whole', line: 1, text: '    return sum(int(x) for x in xs)' },
    { id: 'skips', line: 1, text: '    return sum(xs[1:])' },
    { id: 'biggest', line: 1, text: '    return max(xs)' },
  ],
  tests: [test('test_about_six', near('total([1, 2, 3])', 6, '10')), test('test_six', near('total([1, 2, 3])', 6)), test('test_single', near('total([4])', 4))],
  gap: { inputs: ['[0.5, 0.25]', '[1, 2, 3]', '[4]', '[5, 5]'], answer: 0, mutant: 'whole' },
  useless: 'test_about_six', escapes: 'whole', trust: { verdict: 'no', reason: 'easy' },
  moral: 'If the promise is fractions, test a fraction.',
} });

add({ key: 'num-normalize', level: 3, spec: {
  title: 'shares(xs) divides each number by their total, so the results add up to 1.',
  fn: 'shares',
  impl: L('def shares(xs):', '    s = sum(xs)', '    return [x / s for x in xs]'),
  mutants: [
    { id: 'count', line: 1, text: '    s = len(xs)' },
    { id: 'biggest', line: 1, text: '    s = max(xs)' },
    { id: 'reversed', line: 2, text: '    return [x / s for x in xs[::-1]]' },
  ],
  tests: [test('test_even', 'assert shares([1, 1]) == [0.5, 0.5]'), test('test_all_in_one', 'assert shares([0, 2]) == [0, 1]'), test('test_same_length', 'assert len(shares([1, 1])) == 2')],
  gap: { inputs: ['[3, 1]', '[1, 1]', '[0, 2]', '[1, 0, 2]'], answer: 0, mutant: 'count' },
  useless: 'test_same_length', escapes: 'count', trust: { verdict: 'no', reason: 'easy' },
  moral: 'When two formulas agree on your inputs, choose other inputs.',
} });

add({ key: 'num-root', level: 3, spec: {
  title: 'root(x) finds a square root by improving a guess again and again.',
  fn: 'root',
  impl: L('def root(x):', '    guess = x', '    for step in range(30):', '        guess = (guess + x / guess) / 2', '    return guess'),
  mutants: [
    { id: 'too-few', line: 2, text: '    for step in range(3):' },
    { id: 'no-half', line: 3, text: '        guess = guess + x / guess' },
    { id: 'no-loop', line: 2, text: '    for step in range(0):' },
  ],
  tests: [test('test_four', near('root(4)', 2, '0.5')), test('test_nine', near('root(9)', 3, '0.5')), test('test_hundredth', near('root(0.01)', 0.1, '0.5'))],
  escapes: 'too-few', trust: { verdict: 'no', reason: 'tolerance' },
  moral: 'Choose the tolerance from the accuracy you need, not from what makes the test pass.',
} });

add({ key: 'num-area', level: 1, spec: {
  title: 'circle_area(r) returns the area of a circle, correct to at least four decimal places.',
  fn: 'circle_area',
  impl: L('def circle_area(r):', '    return 3.14159265 * r * r'),
  mutants: [
    { id: 'three', line: 1, text: '    return 3 * r * r' },
    { id: 'around', line: 1, text: '    return 2 * 3.14159265 * r' },
    { id: 'no-square', line: 1, text: '    return 3.14159265 * r' },
  ],
  tests: [test('test_unit', near('circle_area(1)', 3.14159, '0.2')), test('test_half', near('circle_area(0.5)', 0.7854, '0.1')), test('test_zero', near('circle_area(0)', 0, '0.1'))],
  escapes: 'three', trust: { verdict: 'no', reason: 'tolerance' },
  moral: 'Four decimals promised, one decimal tested.',
} });

add({ key: 'num-midpoint', level: 2, spec: {
  title: 'midpoint(a, b) returns the number halfway between a and b.',
  fn: 'midpoint',
  impl: L('def midpoint(a, b):', '    return a + (b - a) / 2'),
  mutants: [
    { id: 'whole', line: 1, text: '    return a + (b - a) // 2' },
    { id: 'half-gap', line: 1, text: '    return (b - a) / 2' },
    { id: 'precedence', line: 1, text: '    return a + b / 2' },
  ],
  tests: [test('test_between', near('midpoint(2, 5)', 3.5)), test('test_negative', near('midpoint(-4, 1)', '(-1.5)')), test('test_same', near('midpoint(0.1, 0.1)', 0.1)), test('test_tiny', near('midpoint(0, 1e-6)', '5e-7', '1e-12'))],
  trust: { verdict: 'yes', reason: 'strong' },
  moral: 'Tight tolerances and awkward inputs are what make a green run mean something.',
} });

add({ key: 'num-speed', level: 1, spec: {
  title: 'speed(distance, time) divides distance by time.',
  fn: 'speed',
  impl: L('def speed(distance, time):', '    return distance / time'),
  mutants: [
    { id: 'whole', line: 1, text: '    return distance // time' },
    { id: 'upside-down', line: 1, text: '    return time / distance' },
    { id: 'times', line: 1, text: '    return distance * time' },
  ],
  tests: [test('test_whole', near('speed(8, 4)', 2))],
  strongest: { candidates: [test('test_whole', near('speed(8, 4)', 2)), test('test_loose', near('speed(10, 4)', 2.5, '10')), test('test_fraction', near('speed(10, 4)', 2.5))] },
  moral: 'The same input with a tighter tolerance is a different test.',
} });

add({ key: 'num-rms', level: 3, spec: {
  title: 'rms(xs) squares the numbers, averages the squares, and takes the square root.',
  fn: 'rms',
  impl: L('def rms(xs):', '    return (sum(x * x for x in xs) / len(xs)) ** 0.5'),
  mutants: [
    { id: 'plain-mean', line: 1, text: '    return sum(xs) / len(xs)' },
    { id: 'no-root', line: 1, text: '    return sum(x * x for x in xs) / len(xs)' },
    { id: 'no-mean', line: 1, text: '    return sum(x * x for x in xs) ** 0.5' },
  ],
  tests: [test('test_ones', near('rms([1, 1])', 1))],
  strongest: { candidates: [test('test_ones', near('rms([1, 1])', 1)), test('test_one_seven', near('rms([1, 7])', 5)), test('test_positive', 'assert rms([-1, 1]) > 0')] },
  moral: 'Ones and zeros are easy to compute and easy to fool.',
} });

add({ key: 'num-growth', level: 2, spec: {
  title: 'grow(start, rate, years) adds interest every year to the amount so far.',
  fn: 'grow',
  impl: L('def grow(start, rate, years):', '    return start * (1 + rate) ** years'),
  mutants: [
    { id: 'simple', line: 1, text: '    return start * (1 + rate * years)' },
    { id: 'no-one', line: 1, text: '    return start * rate ** years' },
    { id: 'one-year', line: 1, text: '    return start * (1 + rate)' },
  ],
  tests: [test('test_one_year', near('grow(100, 0.1, 1)', 110, '1e-6'))],
  strongest: { candidates: [test('test_one_year', near('grow(100, 0.1, 1)', 110, '1e-6')), test('test_no_years', near('grow(100, 0.1, 0)', 100, '1e-6')), test('test_two_years', near('grow(100, 0.1, 2)', 121, '1e-6'))] },
  moral: 'Compounding only shows itself the second time around.',
} });

add({ key: 'num-dot', level: 3, spec: {
  title: 'dot(a, b) multiplies the lists item by item and adds up the products.',
  fn: 'dot',
  impl: L('def dot(a, b):', '    return sum(x * y for x, y in zip(a, b))'),
  mutants: [
    { id: 'adds', line: 1, text: '    return sum(x + y for x, y in zip(a, b))' },
    { id: 'first', line: 1, text: '    return a[0] * b[0]' },
    { id: 'sizes', line: 1, text: '    return sum(abs(x * y) for x, y in zip(a, b))' },
  ],
  tests: [test('test_unit', 'assert dot([1, 0], [1, 0]) == 1')],
  strongest: { candidates: [test('test_unit', 'assert dot([1, 0], [1, 0]) == 1'), test('test_twos', 'assert dot([2, 2], [2, 2]) == 8'), test('test_mixed', 'assert dot([2, 3], [4, -1]) == 5')] },
  moral: 'Two plus two and two times two are both four. Pick inputs that can tell.',
} });

add({ key: 'num-running', level: 2, spec: {
  title: 'add_value(x) keeps a running average in a shared dictionary, and returns it.',
  fn: 'add_value', setup: L('sums = {"count": 0, "total": 0.0}'),
  impl: L('def add_value(x):', '    sums["count"] += 1', '    sums["total"] += x', '    return sums["total"] / sums["count"]'),
  tests: [test('test_starts_at_zero', 'assert sums["count"] == 0'), test('test_first', 'assert add_value(4.0) == 4.0'), test('test_average', 'assert add_value(6.0) == 5.0')],
  alone: 'test_average', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A running total remembers more than the test admits.',
} });

add({ key: 'num-random', level: 3, spec: {
  title: 'next_number() makes a repeatable “random” number from a shared seed.',
  fn: 'next_number', setup: L('seed = [7]'),
  impl: L('def next_number():', '    seed[0] = (seed[0] * 5 + 3) % 16', '    return seed[0]'),
  tests: [test('test_seed', 'assert seed == [7]'), test('test_first', 'assert next_number() == 6'), test('test_following', 'assert next_number() == 1')],
  alone: 'test_following', trust: { verdict: 'no', reason: 'shared' },
  moral: 'Set the seed inside the test, or the order of the tests sets it for you.',
} });

add({ key: 'num-digits', level: 3, spec: {
  title: 'show(x) rounds a number to a shared number of decimal places, 2 at first.',
  fn: 'show', setup: L('places = [2]'),
  impl: L('def show(x):', '    return round(x, places[0])'),
  tests: [test('test_two_places', 'assert show(3.14159) == 3.14'), test('test_change', 'places[0] = 4', 'assert show(3.14159) == 3.1416'), test('test_four_places', 'assert show(2.71828) == 2.7183')],
  alone: 'test_four_places', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A setting changed in one test is a setting changed in the next.',
} });

add({ key: 'num-peak', level: 2, spec: {
  title: 'track(x) remembers the highest value seen so far, and returns it.',
  fn: 'track', setup: L('peak = [0.0]'),
  impl: L('def track(x):', '    peak[0] = max(peak[0], x)', '    return peak[0]'),
  tests: [test('test_low', 'assert track(3.0) == 3.0'), test('test_higher', 'assert track(9.5) == 9.5'), test('test_keeps_highest', 'assert track(1.0) == 9.5')],
  alone: 'test_keeps_highest', trust: { verdict: 'no', reason: 'shared' },
  moral: 'If the expected value comes from another test, so does the result.',
} });

module.exports = { key: 'numerical', concept: 'numerical', weeks: 4, review: true, SCENARIOS: S };
