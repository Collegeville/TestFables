// Pool: errors and bad input (added 2026-12-08, from the Course Fables CS1 dry run). Functions
// that should refuse bad input, and suites that never check they do: planted bugs that accept bad
// input quietly, return a real-looking value instead of failing, or raise the wrong error under a
// test that catches any error at all. Marked for review. The shapes are described in
// tools/scenarios.js; every claim is run.
'use strict';
const L = (...ls) => ls;
const test = (name, ...lines) => ({ name, lines: [`def ${name}():`, ...lines.map((l) => `    ${l}`)] });
// A test that passes only if the call raises the given error.
const raises = (name, call, error = 'ValueError') => test(name, 'try:', `    ${call}`, `except ${error}:`, '    return', 'assert False, "no error raised"');

const S = [];
const add = (s) => S.push({ concept: 'errors', make: () => s.spec, ...s });

// ---------- full scenarios: gap, useless, escapes, trust

add({ key: 'er-age', level: 1, spec: {
  title: 'parse_age(text) turns text into an age from 0 to 130, and raises ValueError for anything else.',
  fn: 'parse_age',
  impl: L('def parse_age(text):', '    age = int(text)', '    if age < 0 or age > 130:', '        raise ValueError("not an age")', '    return age'),
  mutants: [
    { id: 'no-upper', line: 2, text: '    if age < 0:' },
    { id: 'no-check', line: 2, text: '    if False:' },
    { id: 'decimals', line: 1, text: '    age = int(float(text))' },
  ],
  tests: [raises('test_negative', 'parse_age("-5")'), raises('test_decimal', 'parse_age("3.5")'), test('test_whole_number', 'assert isinstance(parse_age("20"), int)')],
  gap: { inputs: ['"200"', '"-5"', '"3.5"', '"45"'], answer: 0, mutant: 'no-upper' },
  useless: 'test_whole_number', escapes: 'no-upper', trust: { verdict: 'no', reason: 'edge' },
  moral: 'A range has two ends: test just past each one.',
} });

add({ key: 'er-ratio', level: 1, spec: {
  title: 'safe_ratio(a, b) returns a / b, or None when b is 0, so a caller can tell "no answer" from a real one.',
  fn: 'safe_ratio',
  impl: L('def safe_ratio(a, b):', '    if b == 0:', '        return None', '    return a / b'),
  mutants: [
    { id: 'zero', line: 2, text: '        return 0' },
    { id: 'whole', line: 3, text: '    return a // b' },
    { id: 'no-guard', line: 1, text: '    if b is None:' },
  ],
  tests: [test('test_half', 'assert safe_ratio(1, 2) == 0.5'), test('test_zero_no_crash', 'safe_ratio(5, 0)'), test('test_runs', 'safe_ratio(4, 2)')],
  gap: { inputs: ['3, 0', '1, 2', '4, 2', '9, 3'], answer: 0, mutant: 'zero' },
  useless: 'test_runs', escapes: 'zero', trust: { verdict: 'no', reason: 'no-assert' },
  moral: 'Checking that it doesn\'t crash isn\'t checking that it\'s right.',
} });

add({ key: 'er-scores', level: 2, spec: {
  title: 'read_scores(lines) turns lines of text into whole numbers, skips blank lines, and raises ValueError on a line that isn\'t a number.',
  fn: 'read_scores',
  impl: L('def read_scores(lines):', '    scores = []', '    for line in lines:', '        if line.strip() == "":', '            continue', '        scores.append(int(line))', '    return scores'),
  mutants: [
    { id: 'swallow', line: 5, text: '        scores.append(int(line) if line.strip().isdigit() else 0)' },
    { id: 'no-skip', line: 3, text: '        if False:' },
    { id: 'drop-last', line: 2, text: '    for line in lines[:-1]:' },
  ],
  tests: [test('test_two', 'assert read_scores(["3\\n", "5\\n"]) == [3, 5]'), test('test_blank', 'assert read_scores(["4\\n", "\\n", "6\\n"]) == [4, 6]'), test('test_gives_list', 'assert isinstance(read_scores(["1\\n"]), list)')],
  gap: { inputs: ['["x\\n"]', '["3\\n", "5\\n"]', '["7\\n"]', '["2\\n", "\\n"]'], answer: 0, mutant: 'swallow' },
  useless: 'test_gives_list', escapes: 'swallow', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Bad data should be loud: test that it raises.',
} });

add({ key: 'er-withdraw', level: 2, spec: {
  title: 'withdraw(balance, amount) returns the new balance, and raises ValueError if amount isn\'t positive or is more than the balance.',
  fn: 'withdraw',
  impl: L('def withdraw(balance, amount):', '    if amount <= 0:', '        raise ValueError("amount must be positive")', '    if amount > balance:', '        raise ValueError("not enough money")', '    return balance - amount'),
  mutants: [
    { id: 'zero-ok', line: 1, text: '    if amount < 0:' },
    { id: 'overdraw', line: 3, text: '    if amount > balance + 100:' },
    { id: 'adds', line: 5, text: '    return balance + amount' },
  ],
  tests: [test('test_normal', 'assert withdraw(50, 20) == 30'), raises('test_too_much', 'withdraw(50, 80)'), test('test_number', 'assert isinstance(withdraw(50, 10), int)')],
  gap: { inputs: ['50, 0', '50, 20', '50, 80', '30, 10'], answer: 0, mutant: 'zero-ok' },
  useless: 'test_number', escapes: 'zero-ok', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Zero sits between allowed and refused: test it.',
} });

add({ key: 'er-lookup', level: 3, spec: {
  title: 'price_of(menu, item) returns the price of item, and raises KeyError with the item\'s name when it isn\'t on the menu.',
  fn: 'price_of',
  impl: L('def price_of(menu, item):', '    if item not in menu:', '        raise KeyError(item)', '    return menu[item]'),
  mutants: [
    { id: 'none', line: 2, text: '        return None' },
    { id: 'doubled', line: 3, text: '    return menu[item] * 2' },
    { id: 'first', line: 3, text: '    return list(menu.values())[0]' },
  ],
  tests: [test('test_tea', 'assert price_of({"tea": 3, "jam": 5}, "tea") == 3'), raises('test_missing', 'price_of({"tea": 3}, "cake")', 'KeyError'), test('test_found', 'assert price_of({"jam": 5}, "jam") is not None')],
  gap: { inputs: ['{"tea": 3, "jam": 5}, "jam"', '{"tea": 3, "jam": 5}, "tea"', '{"jam": 5}, "jam"', '{"tea": 3}, "tea"'], answer: 0, mutant: 'first' },
  useless: 'test_found', escapes: 'first', trust: { verdict: 'no', reason: 'easy' },
  moral: 'When the item you test is first on the list, "take the first one" looks right.',
} });

// ---------- escapes and useless only

add({ key: 'er-average', level: 2, spec: {
  title: 'average(nums) returns the average, and raises ValueError (not ZeroDivisionError) for an empty list, with a clear message.',
  fn: 'average',
  impl: L('def average(nums):', '    if not nums:', '        raise ValueError("no numbers to average")', '    return sum(nums) / len(nums)'),
  mutants: [
    { id: 'zero', line: 2, text: '        return 0' },
    { id: 'no-guard', line: 1, text: '    if nums is None:' },
    { id: 'whole', line: 3, text: '    return sum(nums) // len(nums)' },
  ],
  tests: [test('test_halves', 'assert average([1, 2]) == 1.5'), raises('test_empty_raises', 'average([])', 'Exception'), test('test_a_number', 'assert isinstance(average([2]), (int, float))')],
  useless: 'test_a_number', escapes: 'no-guard',
  moral: '"except Exception" passes for the wrong error too: name the one you expect.',
} });

add({ key: 'er-port', level: 3, spec: {
  title: 'parse_port(text) returns a port number from 1 to 65535, and raises ValueError for anything else.',
  fn: 'parse_port',
  impl: L('def parse_port(text):', '    port = int(text)', '    if not 1 <= port <= 65535:', '        raise ValueError("not a port")', '    return port'),
  mutants: [
    { id: 'zero-ok', line: 2, text: '    if not 0 <= port <= 65535:' },
    { id: 'clamp', line: 3, text: '        return 65535' },
    { id: 'text', line: 4, text: '    return text' },
  ],
  tests: [test('test_web', 'assert parse_port("8080") == 8080'), raises('test_too_big', 'parse_port("70000")'), test('test_positive', 'assert int(parse_port("443")) > 0')],
  useless: 'test_positive', escapes: 'zero-ok', trust: { verdict: 'no', reason: 'edge' },
  moral: 'The lowest refused value is a test of its own.',
} });

// ---------- strongest

add({ key: 'er-password', level: 2, spec: {
  title: 'check_password(pw) returns True, or raises ValueError if pw is shorter than 8 characters or has no digit.',
  fn: 'check_password',
  impl: L('def check_password(pw):', '    if len(pw) < 8:', '        raise ValueError("too short")', '    if not any(c.isdigit() for c in pw):', '        raise ValueError("needs a digit")', '    return True'),
  mutants: [
    { id: 'seven', line: 1, text: '    if len(pw) < 7:' },
    { id: 'no-digit-check', line: 3, text: '    if False:' },
    { id: 'letters', line: 3, text: '    if not any(c.isalpha() for c in pw):' },
  ],
  tests: [test('test_good', 'assert check_password("abcdefg1") is True')],
  strongest: { candidates: [test('test_good', 'assert check_password("abcdefg1") is True'), raises('test_no_digit', 'check_password("abcdefgh")'), raises('test_seven', 'check_password("abcdef1")')] },
  moral: 'Test what should be refused: the happy case catches nothing.',
} });

add({ key: 'er-qty', level: 1, spec: {
  title: 'parse_qty(text) returns a whole number of items, at least 1, and raises ValueError for anything else.',
  fn: 'parse_qty',
  impl: L('def parse_qty(text):', '    n = int(text)', '    if n < 1:', '        raise ValueError("at least 1")', '    return n'),
  mutants: [
    { id: 'zero-ok', line: 2, text: '    if n < 0:' },
    { id: 'decimals', line: 1, text: '    n = int(float(text))' },
    { id: 'no-check', line: 2, text: '    if False:' },
  ],
  tests: [test('test_three', 'assert parse_qty("3") == 3')],
  strongest: { candidates: [test('test_three', 'assert parse_qty("3") == 3'), raises('test_zero', 'parse_qty("0")'), raises('test_decimal', 'parse_qty("2.5")')] },
  moral: 'The smallest refused value catches the most mistakes.',
} });

// ---------- order and shared state

add({ key: 'er-log', level: 1, spec: {
  title: 'record(text) returns text as a whole number, or None, adding text that isn\'t a number to a shared error log.',
  fn: 'record', setup: L('errors = []'),
  impl: L('def record(text):', '    try:', '        return int(text)', '    except ValueError:', '        errors.append(text)', '        return None'),
  tests: [test('test_good', 'assert record("5") == 5'), test('test_bad', 'assert record("x") is None'), test('test_logged', 'assert errors == ["x"]')],
  alone: 'test_logged', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A test that reads a log must write to it first.',
} });

add({ key: 'er-retry', level: 2, spec: {
  title: 'fetch(ok_after) simulates a flaky server: it counts every call in a shared counter and raises ConnectionError until call number ok_after.',
  fn: 'fetch', setup: L('calls = [0]'),
  impl: L('def fetch(ok_after):', '    calls[0] += 1', '    if calls[0] < ok_after:', '        raise ConnectionError("try again")', '    return "data"'),
  tests: [raises('test_first_fails', 'fetch(3)', 'ConnectionError'), raises('test_second_fails', 'fetch(3)', 'ConnectionError'), test('test_third_works', 'assert fetch(3) == "data"')],
  alone: 'test_third_works', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A retry test must make its own failed tries.',
} });

module.exports = { key: 'errors', concept: 'errors', weeks: 2, review: true, SCENARIOS: S };
