// Pool: conditions and missing values. Cutoffs, branch order, "and" against "or", zero and
// negative numbers, None, empty text and missing keys: where an if statement most often hides a bug.
// Marked for review. The shapes are described in tools/scenarios.js; every claim is run.
'use strict';
const L = (...ls) => ls;
const test = (name, ...lines) => ({ name, lines: [`def ${name}():`, ...lines.map((l) => `    ${l}`)] });

const S = [];
const add = (s) => S.push({ concept: 'conditions', make: () => s.spec, ...s });

// ---------- full scenarios: gap, useless, escapes, trust

add({ key: 'cn-grade', level: 1, spec: {
  title: 'grade(score) returns "A" for 90 or more, "B" for 80 or more, and "C" otherwise.',
  fn: 'grade',
  impl: L('def grade(score):', '    if score >= 90:', '        return "A"', '    if score >= 80:', '        return "B"', '    return "C"'),
  mutants: [
    { id: 'b-strict', line: 3, text: '    if score > 80:' },
    { id: 'no-b', line: 4, text: '        return "C"' },
    { id: 'no-a', line: 2, text: '        return "B"' },
  ],
  tests: [test('test_a', 'assert grade(95) == "A"'), test('test_b', 'assert grade(85) == "B"'), test('test_is_text', 'assert isinstance(grade(50), str)')],
  gap: { inputs: ['80', '95', '85', '50'], answer: 0, mutant: 'b-strict' },
  useless: 'test_is_text', escapes: 'b-strict', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Every cutoff needs a test right on it.',
} });

add({ key: 'cn-and-or', level: 2, spec: {
  title: 'can_enter(age, has_ticket) lets someone in only if they are 12 or older and have a ticket.',
  fn: 'can_enter',
  impl: L('def can_enter(age, has_ticket):', '    return age >= 12 and has_ticket'),
  mutants: [
    { id: 'ticket-only', line: 1, text: '    return has_ticket' },
    { id: 'flipped', line: 1, text: '    return age < 12 and has_ticket' },
    { id: 'age-only', line: 1, text: '    return age >= 12' },
  ],
  tests: [test('test_both', 'assert can_enter(30, True) is True'), test('test_no_ticket', 'assert can_enter(30, False) is False'), test('test_yes_or_no', 'assert isinstance(can_enter(20, True), bool)')],
  gap: { inputs: ['8, True', '30, True', '5, False', '40, False'], answer: 0, mutant: 'ticket-only' },
  useless: 'test_yes_or_no', escapes: 'ticket-only', trust: { verdict: 'no', reason: 'easy' },
  moral: 'An "and" needs a test where each side fails on its own.',
} });

add({ key: 'cn-discount', level: 2, spec: {
  title: 'price_after(price, code) halves the price when code is "HALF", in any capitals; any other code, or None, leaves it alone.',
  fn: 'price_after',
  impl: L('def price_after(price, code):', '    if code and code.upper() == "HALF":', '        return price / 2', '    return price'),
  mutants: [
    { id: 'no-none', line: 1, text: '    if code.upper() == "HALF":' },
    { id: 'case', line: 1, text: '    if code == "HALF":' },
    { id: 'always', line: 1, text: '    if True:' },
  ],
  tests: [test('test_lower', 'assert price_after(10, "half") == 5'), test('test_other', 'assert price_after(10, "SAVE") == 10'), test('test_number', 'assert isinstance(price_after(8, "HALF"), (int, float))')],
  gap: { inputs: ['10, None', '10, "HALF"', '10, "half"', '20, "SAVE"'], answer: 0, mutant: 'no-none' },
  useless: 'test_number', escapes: 'no-none', trust: { verdict: 'no', reason: 'edge' },
  moral: 'No code at all is a code too: test None.',
} });

add({ key: 'cn-age-of', level: 1, spec: {
  title: 'age_of(person) returns the "age" in a dictionary, or None when it has no age.',
  fn: 'age_of',
  impl: L('def age_of(person):', '    return person.get("age")'),
  mutants: [
    { id: 'brackets', line: 1, text: '    return person["age"]' },
    { id: 'name', line: 1, text: '    return person.get("name")' },
    { id: 'first-value', line: 1, text: '    return list(person.values())[0]' },
  ],
  tests: [test('test_age', 'assert age_of({"age": 30}) == 30'), test('test_with_name', 'assert age_of({"name": "Ana", "age": 7}) == 7'), test('test_no_change', 'p = {"age": 4}', 'age_of(p)', 'assert p == {"age": 4}')],
  gap: { inputs: ['{"name": "Ana"}', '{"age": 30}', '{"name": "Ana", "age": 7}', '{"age": 0}'], answer: 0, mutant: 'brackets' },
  useless: 'test_no_change', escapes: 'brackets', trust: { verdict: 'no', reason: 'edge' },
  moral: 'A missing key is the case to try first.',
} });

add({ key: 'cn-sign', level: 1, spec: {
  title: 'sign(x) returns 1 for a positive number, -1 for a negative one, and 0 for zero.',
  fn: 'sign',
  impl: L('def sign(x):', '    if x > 0:', '        return 1', '    if x < 0:', '        return -1', '    return 0'),
  mutants: [
    { id: 'zero-neg', line: 3, text: '    if x <= 0:' },
    { id: 'flip', line: 2, text: '        return -1' },
    { id: 'no-neg', line: 4, text: '        return 0' },
  ],
  tests: [test('test_positive', 'assert sign(5) == 1'), test('test_negative', 'assert sign(-3) == -1'), test('test_whole', 'assert isinstance(sign(2), int)')],
  gap: { inputs: ['0', '5', '-3', '12'], answer: 0, mutant: 'zero-neg' },
  useless: 'test_whole', escapes: 'zero-neg', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Zero is on neither side; give it its own test.',
} });

add({ key: 'cn-leap', level: 3, spec: {
  title: 'is_leap(year) says whether a year is a leap year: divisible by 4, except centuries, except every 400 years.',
  fn: 'is_leap',
  impl: L('def is_leap(year):', '    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)'),
  mutants: [
    { id: 'no-400', line: 1, text: '    return year % 4 == 0 and year % 100 != 0' },
    { id: 'four-only', line: 1, text: '    return year % 4 == 0' },
    { id: 'hundred', line: 1, text: '    return year % 100 != 0' },
  ],
  tests: [test('test_2023', 'assert not is_leap(2023)'), test('test_1900', 'assert not is_leap(1900)'), test('test_yes_or_no', 'assert isinstance(is_leap(1996), bool)')],
  gap: { inputs: ['2000', '2024', '2023', '1900'], answer: 0, mutant: 'no-400' },
  useless: 'test_yes_or_no', escapes: 'no-400', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Each exception in a chain needs its own test, the last one too.',
} });

add({ key: 'cn-clamp', level: 1, spec: {
  title: 'clamp(x, low, high) keeps x between low and high: below low gives low, above high gives high.',
  fn: 'clamp',
  impl: L('def clamp(x, low, high):', '    if x < low:', '        return low', '    if x > high:', '        return high', '    return x'),
  mutants: [
    { id: 'no-high', line: 3, text: '    if x > high + 10:' },
    { id: 'swap', line: 2, text: '        return high' },
    { id: 'no-low', line: 1, text: '    if x > low:' },
  ],
  tests: [test('test_below', 'assert clamp(-5, 0, 10) == 0'), test('test_inside', 'assert clamp(5, 0, 10) == 5'), test('test_in_range', 'assert 0 <= clamp(7, 0, 10) <= 10')],
  gap: { inputs: ['15, 0, 10', '-5, 0, 10', '5, 0, 10', '10, 0, 10'], answer: 0, mutant: 'no-high' },
  useless: 'test_in_range', escapes: 'no-high', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Two limits, two tests: check both sides.',
} });

add({ key: 'cn-greet', level: 2, spec: {
  title: 'greet(name) returns "Hello, " + name + "!", or "Hello, friend!" when name is empty or None.',
  fn: 'greet',
  impl: L('def greet(name):', '    if not name:', '        name = "friend"', '    return "Hello, " + name + "!"'),
  mutants: [
    { id: 'none-only', line: 1, text: '    if name is None:' },
    { id: 'no-default', line: 1, text: '    if name == "nobody":' },
    { id: 'no-bang', line: 3, text: '    return "Hello, " + name' },
  ],
  tests: [test('test_name', 'assert greet("Ana") == "Hello, Ana!"'), test('test_none', 'assert greet(None) == "Hello, friend!"'), test('test_hello', 'assert greet("Bo").startswith("Hello")')],
  gap: { inputs: ['""', '"Ana"', 'None', '"Bo"'], answer: 0, mutant: 'none-only' },
  useless: 'test_hello', escapes: 'none-only', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Empty and missing are different inputs; test both.',
} });

add({ key: 'cn-describe', level: 2, spec: {
  title: 'describe(temp) returns "hot" above 30 degrees, "warm" above 20, and "cool" otherwise.',
  fn: 'describe',
  impl: L('def describe(temp):', '    if temp > 30:', '        return "hot"', '    elif temp > 20:', '        return "warm"', '    return "cool"'),
  mutants: [
    { id: 'order', line: 1, text: '    if temp > 20:' },
    { id: 'cool-shift', line: 3, text: '    elif temp > 0:' },
    { id: 'hot-warm', line: 2, text: '        return "warm"' },
  ],
  tests: [test('test_hot', 'assert describe(35) == "hot"'), test('test_cool', 'assert describe(10) == "cool"'), test('test_a_word', 'assert describe(18) in ("hot", "warm", "cool")')],
  gap: { inputs: ['25', '35', '10', '40'], answer: 0, mutant: 'order' },
  useless: 'test_a_word', escapes: 'order', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Test the middle band: that is where the order of the branches shows.',
} });

// ---------- escapes and trust

add({ key: 'cn-first-word', level: 1, spec: {
  title: 'first_word(text) returns the first word of text, or "" when there are no words.',
  fn: 'first_word',
  impl: L('def first_word(text):', '    words = text.split()', '    return words[0] if words else ""'),
  mutants: [
    { id: 'no-empty', line: 2, text: '    return words[0]' },
    { id: 'letters', line: 1, text: '    words = list(text)' },
    { id: 'last', line: 2, text: '    return words[-1] if words else ""' },
  ],
  tests: [test('test_two', 'assert first_word("hello world") == "hello"'), test('test_one', 'assert first_word("hi") == "hi"')],
  escapes: 'no-empty', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Empty text is the first input to try.',
} });

add({ key: 'cn-largest', level: 2, spec: {
  title: 'largest(xs) returns the largest number in a list, or None for an empty list.',
  fn: 'largest',
  impl: L('def largest(xs):', '    if not xs:', '        return None', '    best = xs[0]', '    for x in xs[1:]:', '        if x > best:', '            best = x', '    return best'),
  mutants: [
    { id: 'zero-start', line: 3, text: '    best = 0' },
    { id: 'flip', line: 5, text: '        if x < best:' },
    { id: 'no-guard', line: 1, text: '    if xs is None:' },
  ],
  tests: [test('test_mixed', 'assert largest([3, 9, 2]) == 9'), test('test_empty', 'assert largest([]) is None')],
  escapes: 'zero-start', trust: { verdict: 'no', reason: 'easy' },
  moral: 'Starting from 0 only works while every number is positive.',
} });

add({ key: 'cn-fizz', level: 2, spec: {
  title: 'fizz_label(n) returns "Fizz" for multiples of 3, "Buzz" for multiples of 5, "FizzBuzz" for both, and the number as text otherwise.',
  fn: 'fizz_label',
  impl: L('def fizz_label(n):', '    if n % 15 == 0:', '        return "FizzBuzz"', '    if n % 3 == 0:', '        return "Fizz"', '    if n % 5 == 0:', '        return "Buzz"', '    return str(n)'),
  mutants: [
    { id: 'no-both', line: 1, text: '    if n % 30 == 0:' },
    { id: 'five-twice', line: 3, text: '    if n % 5 == 0:' },
    { id: 'number', line: 7, text: '    return n' },
  ],
  tests: [test('test_three', 'assert fizz_label(3) == "Fizz"'), test('test_five', 'assert fizz_label(5) == "Buzz"'), test('test_fifteen', 'assert fizz_label(15) == "FizzBuzz"'), test('test_seven', 'assert fizz_label(7) == "7"')],
  trust: { verdict: 'yes', reason: 'strong' },
  moral: 'Test the case where both rules apply: that is where the order matters.',
} });

// ---------- strongest

add({ key: 'cn-band', level: 2, spec: {
  title: 'band(score) returns "low" below 40, "mid" from 40 to 69, and "high" from 70.',
  fn: 'band',
  impl: L('def band(score):', '    if score >= 70:', '        return "high"', '    if score >= 40:', '        return "mid"', '    return "low"'),
  mutants: [
    { id: 'high-strict', line: 1, text: '    if score > 70:' },
    { id: 'mid-strict', line: 3, text: '    if score > 40:' },
    { id: 'no-mid', line: 4, text: '        return "low"' },
  ],
  tests: [test('test_middle', 'assert band(55) == "mid"')],
  strongest: { candidates: [test('test_middle', 'assert band(55) == "mid"'), test('test_seventy', 'assert band(70) == "high"'), test('test_forty', 'assert band(40) == "mid"')] },
  moral: 'A test on a cutoff checks the cutoff and the band it opens.',
} });

add({ key: 'cn-setting', level: 3, spec: {
  title: 'setting(options, key, default) returns options[key] if the key is there, even if its value is 0, and default otherwise.',
  fn: 'setting',
  impl: L('def setting(options, key, default):', '    return options.get(key, default)'),
  mutants: [
    { id: 'or', line: 1, text: '    return options.get(key) or default' },
    { id: 'ignores', line: 1, text: '    return default' },
    { id: 'no-default', line: 1, text: '    return options.get(key)' },
  ],
  tests: [test('test_found', 'assert setting({"size": 3}, "size", 1) == 3')],
  strongest: { candidates: [test('test_found', 'assert setting({"size": 3}, "size", 1) == 3'), test('test_missing', 'assert setting({}, "size", 1) == 1'), test('test_zero', 'assert setting({"size": 0}, "size", 1) == 0')] },
  moral: 'A stored 0 is the value that "or default" throws away.',
} });

add({ key: 'cn-even', level: 1, spec: {
  title: 'is_even(n) says whether a whole number, positive, negative or zero, is even.',
  fn: 'is_even',
  impl: L('def is_even(n):', '    return n % 2 == 0'),
  mutants: [
    { id: 'positive', line: 1, text: '    return n % 2 == 0 and n > 0' },
    { id: 'odd', line: 1, text: '    return n % 2 == 1' },
    { id: 'digits', line: 1, text: '    return n in (0, 2, 4, 6, 8)' },
  ],
  tests: [test('test_four', 'assert is_even(4)')],
  strongest: { candidates: [test('test_four', 'assert is_even(4)'), test('test_zero', 'assert is_even(0)'), test('test_minus_two', 'assert is_even(-2)')] },
  moral: 'Negative numbers are numbers too: one -2 checks three bugs.',
} });

add({ key: 'cn-can-post', level: 1, spec: {
  title: 'can_post(logged_in, banned) allows a post only from someone logged in and not banned.',
  fn: 'can_post',
  impl: L('def can_post(logged_in, banned):', '    return logged_in and not banned'),
  mutants: [
    { id: 'ignores-ban', line: 1, text: '    return logged_in' },
    { id: 'or', line: 1, text: '    return logged_in or not banned' },
    { id: 'always', line: 1, text: '    return True' },
  ],
  tests: [test('test_allowed', 'assert can_post(True, False) is True')],
  strongest: { candidates: [test('test_allowed', 'assert can_post(True, False) is True'), test('test_banned', 'assert can_post(True, True) is False'), test('test_guest', 'assert can_post(False, False) is False')] },
  moral: 'The case that should be refused is the one to test.',
} });

// ---------- order and shared state

add({ key: 'cn-seen', level: 1, spec: {
  title: 'first_time(name) returns True the first time a name is seen and False after that, using a shared set.',
  fn: 'first_time', setup: L('seen = set()'),
  impl: L('def first_time(name):', '    if name in seen:', '        return False', '    seen.add(name)', '    return True'),
  tests: [test('test_new', 'assert first_time("ana") is True'), test('test_again', 'assert first_time("ana") is False'), test('test_other', 'assert first_time("bo") is True')],
  alone: 'test_again', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A test that says "again" needs its own first time.',
} });

add({ key: 'cn-lockout', level: 2, spec: {
  title: 'try_login(user) counts each try in a shared record and allows at most three tries per user.',
  fn: 'try_login', setup: L('tries = {}'),
  impl: L('def try_login(user):', '    tries[user] = tries.get(user, 0) + 1', '    return tries[user] <= 3'),
  tests: [test('test_first', 'assert try_login("ana") is True'), test('test_second', 'assert try_login("ana") is True'), test('test_locked', 'try_login("ana")', 'assert try_login("ana") is False')],
  alone: 'test_locked', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A lockout test must make every try itself.',
} });

add({ key: 'cn-ticket', level: 1, spec: {
  title: 'next_ticket() returns the next ticket number from a shared counter, starting at 1.',
  fn: 'next_ticket', setup: L('counter = [0]'),
  impl: L('def next_ticket():', '    counter[0] += 1', '    return counter[0]'),
  tests: [test('test_first', 'assert next_ticket() == 1'), test('test_second', 'assert next_ticket() == 2'), test('test_positive', 'assert next_ticket() > 0')],
  alone: 'test_second', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A ticket number depends on every ticket before it.',
} });

add({ key: 'cn-mode', level: 2, spec: {
  title: 'set_mode(mode) changes a shared display mode, which starts as "light", and returns the mode it replaced.',
  fn: 'set_mode', setup: L('state = {"mode": "light"}'),
  impl: L('def set_mode(mode):', '    old = state["mode"]', '    state["mode"] = mode', '    return old'),
  tests: [test('test_default', 'assert state["mode"] == "light"'), test('test_dark', 'assert set_mode("dark") == "light"'), test('test_back', 'assert set_mode("light") == "dark"')],
  alone: 'test_back', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A test that undoes a change must make the change first.',
} });

module.exports = { key: 'conditions', concept: 'conditions', weeks: 4, review: true, SCENARIOS: S };
