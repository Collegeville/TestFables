// Pool: acceptance tests. Does the suite test what the user asked for? Marked for review.
//
// Each scenario lists requests from a user, and for each request a version of the code that breaks
// that request, and a test for it. The suite leaves one request untested. Everything is run:
//   covers   the named test fails on exactly one of those versions (breaking a request can break
//            another's test too; such tests are not asked about)
//   asked    the suite passes on exactly one of those versions: the request nobody tests
//   add      of three new tests, exactly one fails on that version; all pass on the correct code
//   extra    the named test fails on another version that meets every request: nobody asked for it
//   build    the version that passes the whole suite yet is not what was asked for
//   ready    ready only when every request's broken version fails some test
'use strict';

const T = (name, ...lines) => ({ name, lines: [`def ${name}():`, ...lines.map((l) => `    assert ${l}`)] });
const req = (text, line, broken, test) => ({ text, line, broken, test });
const S = [];
const add = (s) => S.push(s);

add({ key: 'password', fn: 'password_ok', title: 'A check for new passwords.', untested: 2, moral: 'A request nobody tests is a request nobody will notice losing.',
  impl: ['def password_ok(p):', '    long = len(p) >= 8', '    digit = any(c.isdigit() for c in p)', '    solid = " " not in p', '    return long and digit and solid'],
  requests: [
    req('At least 8 characters.', 1, '    long = True', T('test_short', 'not password_ok("ab1")')),
    req('At least one digit.', 2, '    digit = True', T('test_no_digit', 'not password_ok("abcdefgh")')),
    req('No spaces.', 3, '    solid = True', T('test_space', 'not password_ok("abc def 12")')),
    req('Anything that meets the rules is accepted.', 4, '    return False', T('test_good', 'password_ok("abcdefg1")')),
  ],
  more: [T('test_very_short', 'not password_ok("1")'), T('test_longer', 'password_ok("a1b2c3d4e5")')],
  extra: { test: T('test_real_bool', 'password_ok("ab1") is False'), alt: ['def password_ok(p):', '    long = len(p) >= 8', '    digit = any(c.isdigit() for c in p)', '    solid = " " not in p', '    return 1 if long and digit and solid else 0'] } });

add({ key: 'receipt', fn: 'receipt_total', title: 'The total on a receipt.', untested: 3, moral: 'The exceptions are where the user is looking.',
  impl: ['def receipt_total(prices, member):', '    total = sum(prices)', '    if member:', '        total = total * 90 / 100', '    if total > 50:', '        return total', '    return total + 5 if prices else 0'],
  requests: [
    req('Add up the prices.', 1, '    total = len(prices)', T('test_sum', 'receipt_total([40, 60], False) == 100')),
    req('Members get 10% off.', 3, '        total = total', T('test_member', 'receipt_total([100], True) == 90')),
    req('Orders of 50 or less pay 5 for delivery.', 6, '    return total', T('test_delivery', 'receipt_total([20], False) == 25')),
    req('An empty order costs nothing.', 6, '    return total + 5', T('test_empty', 'receipt_total([], False) == 0')),
  ],
  more: [T('test_one_big', 'receipt_total([80], False) == 80'), T('test_small_order', 'receipt_total([10, 10], False) == 25')],
  extra: { test: T('test_text_form', 'str(receipt_total([100], True)) == "90.0"'), alt: ['def receipt_total(prices, member):', '    total = sum(prices)', '    if member:', '        total = round(total * 90 / 100)', '    if total > 50:', '        return total', '    return total + 5 if prices else 0'] } });

add({ key: 'search', fn: 'find_titles', title: 'Search in a list of book titles.', untested: 1, moral: 'Users ask in plain words; each one needs a test.',
  impl: ['def find_titles(titles, word):', '    hits = []', '    for t in titles:', '        if word.lower() in t.lower():', '            hits.append(t)', '    return sorted(hits)'],
  requests: [
    req('Return every title that contains the word.', 4, '            hits = [t]', T('test_all_hits', 'len(find_titles(["red ox", "red fox"], "red")) == 2')),
    req('Capital letters do not matter.', 3, '        if word in t:', T('test_capitals', 'find_titles(["Red Ox"], "red") == ["Red Ox"]')),
    req('List the results in alphabetical order.', 5, '    return hits', T('test_order', 'find_titles(["b a", "a a"], "a") == ["a a", "b a"]')),
    req('Leave out titles without the word.', 3, '        if True:', T('test_leaves_out', 'find_titles(["sun", "moon"], "sun") == ["sun"]')),
  ],
  more: [T('test_one_title', 'find_titles(["sea"], "sea") == ["sea"]'), T('test_none', 'find_titles([], "sea") == []')] });

add({ key: 'reminder', fn: 'days_to_remind', title: 'Which days to send a reminder before an event.', untested: 0, moral: 'Testing everything but the main request still misses the main request.',
  impl: ['def days_to_remind(days_left):', '    days = [7, 1]', '    days = [d for d in days if d <= days_left]', '    if days_left < 0:', '        return []', '    return days or [0]'],
  requests: [
    req('Remind a week before and a day before.', 1, '    days = [1]', T('test_week_and_day', 'days_to_remind(30) == [7, 1]')),
    req('Skip a reminder whose day has passed.', 2, '    days = [d for d in days]', T('test_skip_past', 'days_to_remind(3) == [1]')),
    req('Send nothing after the event.', 4, '        return [0]', T('test_after', 'days_to_remind(-2) == []')),
    req('On the day itself, remind today.', 5, '    return days', T('test_today', 'days_to_remind(0) == [0]')),
  ],
  more: [T('test_two_days', 'days_to_remind(2) == [1]'), T('test_long_after', 'days_to_remind(-30) == []')],
  extra: { test: T('test_no_floats', 'repr(days_to_remind(3)) == "[1]"'), alt: ['def days_to_remind(days_left):', '    days = [7.0, 1.0]', '    days = [d for d in days if d <= days_left]', '    if days_left < 0:', '        return []', '    return days or [0]'] } });

add({ key: 'username', fn: 'make_username', title: 'A username made from a person’s name.', untested: 3, moral: 'Read the request list with a finger on each line.',
  impl: ['def make_username(first, last, taken):', '    name = first[0] + last', '    name = name.lower()', '    name = name.replace(" ", "")', '    n = 2', '    base = name', '    while name in taken:', '        name = base + str(n)', '        n += 1', '    return name'],
  requests: [
    req('First initial, then the last name.', 1, '    name = first + last', T('test_initial', 'make_username("Ann", "Lee", []) == "alee"')),
    req('All lowercase.', 2, '    name = name', T('test_lower', 'make_username("a", "Poe", []) == "apoe"')),
    req('No spaces.', 3, '    name = name', T('test_spaces', 'make_username("A", "de la Cruz", []) == "adelacruz"')),
    req('If it is taken, add a number, starting with 2.', 6, '    while False:', T('test_taken', 'make_username("Ann", "Lee", ["alee"]) == "alee2"')),
  ],
  more: [T('test_other_taken', 'make_username("Bo", "Kay", ["alee"]) == "bkay"'), T('test_short', 'make_username("Al", "Yu", []) == "ayu"')] });

add({ key: 'temperature', fn: 'alarm', title: 'An alarm for a freezer.', untested: 2, moral: 'The silent case is a request too.',
  impl: ['def alarm(readings):', '    if not readings:', '        return "no data"', '    last = readings[-3:]', '    if len(last) == 3 and all(t > -15 for t in last):', '        return "too warm"', '    return "ok"'],
  requests: [
    req('Warn when the last three readings are all above -15.', 5, '        return "ok"', T('test_warm', 'alarm([-10, -10, -10]) == "too warm"')),
    req('One warm reading alone is no reason to warn.', 4, '    if any(t > -15 for t in last):', T('test_single', 'alarm([-20, -20, -10]) == "ok"')),
    req('Say “no data” when there are no readings.', 2, '        return "ok"', T('test_no_data', 'alarm([]) == "no data"')),
    req('Look only at the latest readings, not old ones.', 3, '    last = readings[:3]', T('test_latest', 'alarm([-20, -20, -20, -9, -9, -9]) == "too warm"')),
  ],
  more: [T('test_cold', 'alarm([-20, -21, -22]) == "ok"'), T('test_very_warm', 'alarm([5, 6, 7]) == "too warm"')] });

add({ key: 'split-bill', fn: 'split_bill', title: 'Splitting a bill, in cents, among friends.', untested: 1, moral: 'When money is shared, test that it adds up.',
  impl: ['def split_bill(cents, people):', '    share = cents // people', '    left = cents - share * people', '    shares = [share] * people', '    for i in range(left):', '        shares[i] += 1', '    return shares'],
  requests: [
    req('One share for each person.', 3, '    shares = [share] * people + [0]', T('test_count', 'len(split_bill(900, 3)) == 3')),
    req('The shares add up to the whole bill.', 4, '    for i in range(0):', T('test_adds_up', 'sum(split_bill(1000, 3)) == 1000')),
    req('An even bill is split evenly.', 3, '    shares = [share + 1] + [share] * (people - 2) + [share - 1]', T('test_even', 'split_bill(900, 3) == [300, 300, 300]')),
    req('No share is ever negative.', 6, '    return shares if cents else [-1] * people', T('test_not_negative', 'min(split_bill(0, 4)) >= 0')),
  ],
  more: [T('test_two', 'split_bill(500, 2) == [250, 250]'), T('test_one', 'split_bill(700, 1) == [700]')],
  extra: { test: T('test_first_pays_more', 'split_bill(1000, 3)[0] == 334'), alt: ['def split_bill(cents, people):', '    share = cents // people', '    left = cents - share * people', '    shares = [share] * people', '    for i in range(left):', '        shares[-1 - i] += 1', '    return shares'] } });

add({ key: 'phone', fn: 'tidy_phone', title: 'Tidying phone numbers for a contact list.', untested: 0, moral: 'A suite can pass every day and never try the main thing.',
  impl: ['def tidy_phone(text):', '    digits = "".join(c for c in text if c.isdigit())', '    if len(digits) == 11 and digits[0] == "1":', '        digits = digits[1:]', '    if len(digits) != 10:', '        return None', '    return digits[:3] + "-" + digits[3:6] + "-" + digits[6:]'],
  requests: [
    req('Ignore spaces, dots and parentheses.', 1, '    digits = text', T('test_marks', 'tidy_phone("(320) 555 0199") == "320-555-0199"')),
    req('Drop a leading 1.', 3, '        digits = digits', T('test_leading_one', 'tidy_phone("13205550199") == "320-555-0199"')),
    req('Give None when the number is not complete.', 5, '        return digits', T('test_incomplete', 'tidy_phone("5550199") is None')),
    req('Write it as 320-555-0199.', 6, '    return digits[:3] + "." + digits[3:6] + "." + digits[6:]', T('test_form', 'tidy_phone("3205550199") == "320-555-0199"')),
  ],
  more: [T('test_too_long', 'tidy_phone("320555019999") is None'), T('test_another', 'tidy_phone("6125550123") == "612-555-0123"')] });

add({ key: 'library', fn: 'can_borrow', title: 'Whether a library member may borrow another book.', untested: 2, moral: 'Two rules tested and one forgotten is not two thirds safe.',
  impl: ['def can_borrow(books_out, days_late, is_child):', '    most = 3 if is_child else 10', '    if books_out >= most:', '        return False', '    if days_late > 0:', '        return False', '    return True'],
  requests: [
    req('Adults may have up to 10 books.', 1, '    most = 3', T('test_adult', 'can_borrow(5, 0, False)')),
    req('Children may have up to 3 books.', 1, '    most = 10', T('test_child', 'not can_borrow(3, 0, True)')),
    req('No borrowing while a book is late.', 5, '        return True', T('test_late', 'not can_borrow(1, 4, False)')),
    req('No one goes over the limit.', 3, '        return books_out < 20 and not is_child', T('test_limit', 'not can_borrow(10, 0, False)')),
  ],
  more: [T('test_first_book', 'can_borrow(0, 0, False)'), T('test_child_two', 'can_borrow(2, 0, True)')],
  extra: { test: T('test_exact_true', 'can_borrow(0, 0, False) is True'), alt: ['def can_borrow(books_out, days_late, is_child):', '    most = 3 if is_child else 10', '    if books_out >= most:', '        return False', '    if days_late > 0:', '        return False', '    return most - books_out'] } });

add({ key: 'headline', fn: 'shorten', title: 'Shortening headlines for a small screen.', untested: 3, moral: 'Ask of each request: which test would fail without it?',
  impl: ['def shorten(text, limit):', '    text = text.strip()', '    if len(text) <= limit:', '        return text', '    cut = text[:limit]', '    if " " in cut:', '        cut = cut[:cut.rindex(" ")]', '    return cut + "…"'],
  requests: [
    req('Leave short headlines as they are.', 3, '        return text + "…"', T('test_short', 'shorten("Hi all", 10) == "Hi all"')),
    req('Show “…” where something was cut.', 7, '    return cut', T('test_dots', 'shorten("one two three", 9).endswith("…")')),
    req('Remove spaces at the ends.', 1, '    text = text', T('test_trim', 'shorten("  Hi  ", 10) == "Hi"')),
    req('Never cut a word in half.', 5, '    if False:', T('test_whole_words', 'shorten("one two three", 9) == "one two…"')),
  ],
  more: [T('test_exact', 'shorten("abcde", 5) == "abcde"'), T('test_one_long_word', 'shorten("abcdefgh", 4) == "abcd…"')] });

add({ key: 'scores', fn: 'rank_players', title: 'A ranking of players by score.', untested: 1, moral: 'Ties are a request, whether or not anyone tests them.',
  impl: ['def rank_players(scores):', '    names = [n for n in scores if scores[n] is not None]', '    names.sort()', '    names.sort(key=lambda n: scores[n], reverse=True)', '    return names[:3]'],
  requests: [
    req('Highest score first.', 3, '    names.sort(key=lambda n: scores[n])', T('test_highest', 'rank_players({"a": 1, "b": 9}) == ["b", "a"]')),
    req('Players with the same score are in alphabetical order.', 2, '    names.reverse()', T('test_ties', 'rank_players({"amy": 5, "zoe": 5}) == ["amy", "zoe"]')),
    req('Show only the top three.', 4, '    return names', T('test_three', 'len(rank_players({"a": 4, "b": 3, "c": 2, "d": 1})) == 3')),
    req('Leave out players who have not played (None).', 1, '    names = [n for n in scores]', T('test_not_played', 'rank_players({"a": 2, "b": None}) == ["a"]')),
  ],
  more: [T('test_single', 'rank_players({"a": 7}) == ["a"]'), T('test_no_players', 'rank_players({}) == []')] });

add({ key: 'parking', fn: 'parking_fee', title: 'The fee for parking, by the minute.', untested: 0, moral: 'Free is a price. Test it.',
  impl: ['def parking_fee(minutes):', '    if minutes <= 15:', '        return 0', '    hours = (minutes + 59) // 60', '    fee = hours * 2', '    return min(fee, 12)'],
  requests: [
    req('The first 15 minutes are free.', 2, '        return 2', T('test_free', 'parking_fee(10) == 0')),
    req('Each hour costs 2.', 4, '    fee = hours * 3', T('test_rate', 'parking_fee(120) == 4')),
    req('A started hour counts as a whole one.', 3, '    hours = max(1, minutes // 60)', T('test_started', 'parking_fee(61) == 4')),
    req('Never more than 12.', 5, '    return fee', T('test_cap', 'parking_fee(600) == 12')),
  ],
  more: [T('test_three_hours', 'parking_fee(180) == 6'), T('test_all_day', 'parking_fee(1440) == 12')],
  extra: { test: T('test_dollars_whole', 'isinstance(parking_fee(60), int)'), alt: ['def parking_fee(minutes):', '    if minutes <= 15:', '        return 0', '    hours = (minutes + 59) // 60', '    fee = hours * 2.0', '    return min(fee, 12)'] } });

// ---------- the questions, each run before it is kept

const code = (lines) => lines.join('\n');
const broken = (s, q) => s.impl.map((l, i) => (i === q.line ? q.broken : l));
const asTests = (tests) => tests.map((t) => ({ name: t.name, code: code(t.lines) }));

function measure(s, runAll) {
  const all = [...s.requests.map((q) => q.test), ...s.more, ...(s.extra ? [s.extra.test] : [])];
  const job = (key, impl) => ({ key, impl: code(impl), setup: '', tests: asTests(all), mode: 'alone' });
  const res = runAll([job('right', s.impl), ...s.requests.map((q, i) => job(`b${i}`, broken(s, q))), ...(s.extra ? [job('alt', s.extra.alt)] : [])]);
  const bad = (msg) => { throw new Error(`${s.fn}: ${msg}`); };
  for (const t of all) if (res.right[t.name] !== 'pass') bad(`${t.name} fails on the correct code`);
  // Each broken version fails its own request's test; the untested one's fails no other test.
  s.requests.forEach((q, i) => { if (res[`b${i}`][q.test.name] === 'pass') bad(`${q.test.name} misses its own broken version`); });
  s.requests.forEach((q, i) => { if (i !== s.untested && res[`b${s.untested}`][q.test.name] !== 'pass') bad(`${q.test.name} notices the untested request`); });
  // Tests that fail for exactly one request.
  res.exact = s.requests.map((q, j) => j).filter((j) => s.requests.filter((_, i) => res[`b${i}`][s.requests[j].test.name] !== 'pass').length === 1);
  for (const t of s.more) if (res[`b${s.untested}`][t.name] !== 'pass') bad(`${t.name} notices the untested request`);
  if (s.extra) {
    s.requests.forEach((q) => { if (res.alt[q.test.name] !== 'pass') bad(`the other version breaks “${q.text}”`); });
    if (res.alt[s.extra.test.name] === 'pass') bad(`${s.extra.test.name} accepts the other version`);
  }
  return res;
}

const DAY_KINDS = { 1: ['covers'], 2: ['asked'], 3: ['add'], 4: ['extra'], 5: ['ready', 'covers'], 6: ['build'], 7: ['covers', 'asked', 'add'] };
const has = (s, kind) => kind !== 'extra' || !!s.extra;

function ask(s, kinds, label, { runAll, rng }, { full = false } = {}) {
  const measured = measure(s, runAll);
  const r = rng(label);
  const suite = s.requests.filter((q, i) => full || i !== s.untested).map((q) => q.test);
  const missing = s.requests[s.untested];
  const context = (extra = {}) => ({ title: s.title, requests: s.requests.map((q) => q.text), code: [], tests: suite, ...extra });
  const shuffled = (list, right) => {
    const order = r.shuffle(list.map((_, i) => i));
    return { order, answer: order.indexOf(right) };
  };
  const Q = {
    covers() {
      const tested = measured.exact.filter((i) => full || i !== s.untested);
      if (!tested.length) throw new Error(`${s.fn}: no test checks exactly one request`);
      const i = r.pick(tested);
      const { order, answer } = shuffled(s.requests, i);
      return { kind: 'covers', label: 'Covers', prompt: `Which request does ${s.requests[i].test.name} check?`, context: context(), choices: order.map((k) => ({ label: s.requests[k].text })), answer,
        explanation: `We broke one request at a time. ${s.requests[i].test.name} failed only when “${s.requests[i].text}” was broken, with “${s.requests[i].broken.trim()}” on line ${s.requests[i].line + 1}.` };
    },
    asked() {
      const { order, answer } = shuffled(s.requests, s.untested);
      return { kind: 'asked', label: 'Missing', prompt: 'All these tests pass. Which request does no test check?', context: context(), choices: order.map((k) => ({ label: s.requests[k].text })), answer,
        explanation: `We broke “${missing.text}” (“${missing.broken.trim()}” on line ${missing.line + 1}), and every test still passed. Breaking any of the others makes a test fail.` };
    },
    add() {
      const list = [missing.test, ...s.more];
      const { order, answer } = shuffled(list, 0);
      return { kind: 'add', label: 'Add', prompt: 'One request is not tested yet. Which new test would check it?', context: context(), choices: order.map((k) => ({ label: list[k].name, lines: list[k].lines })), answer,
        explanation: `The untested request is “${missing.text}” Of the three, only ${missing.test.name} fails when it is broken; the other two pass either way.` };
    },
    extra() {
      const list = [...suite, s.extra.test];
      const { order, answer } = shuffled(list, list.length - 1);
      return { kind: 'extra', label: 'Unasked', prompt: 'One of these tests demands something nobody asked for. Which one?', context: context({ code: s.impl, tests: list }), choices: order.map((k) => ({ test: list[k].name, label: list[k].name })), answer,
        explanation: `We wrote another version that meets every request, and ${s.extra.test.name} rejected it. The other tests accepted it.` };
    },
    build() {
      const { order, answer } = shuffled(s.requests, s.untested);
      const line = (q) => `Line ${q.line + 1}: ${q.broken.trim()}`;
      return { kind: 'build', label: 'Wrong build', prompt: 'Each choice changes one line, and each breaks a request. Which would these tests accept anyway?', context: context({ code: s.impl }), choices: order.map((k) => ({ label: line(s.requests[k]) })), answer,
        explanation: `With “${missing.broken.trim()}”, “${missing.text}” no longer holds, yet every test passes. Each of the others fails a test.` };
    },
    ready() {
      return { kind: 'ready', label: 'Ready', prompt: 'All the tests pass. Do they show that every request is met?', context: context(), choices: [{ label: 'Yes, every request is tested' }, { label: 'No, a request is not tested' }], answer: full ? 0 : 1,
        explanation: full ? 'Yes. We broke each request in turn, and each time a test failed.' : `No. With “${missing.text}” broken, every test still passes.` };
    },
  };
  return { qs: kinds.map((k) => Q[k]()), moral: s.moral, size: s.requests.length, codeLines: s.impl.length };
}

module.exports = { key: 'acceptance', concept: 'acceptance', weeks: 4, review: true, SCENARIOS: S, DAY_KINDS, KINDS: ['covers', 'asked', 'add', 'extra', 'build'], has, ask };
