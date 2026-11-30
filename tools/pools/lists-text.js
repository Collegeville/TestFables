// Pool: lists and text. Slices that are off by one, empty and exact-fit inputs, duplicates, order,
// ties, capitals and stray spaces: where everyday unit tests most often miss a bug.
// Marked for review. The shapes are described in tools/scenarios.js; every claim is run.
'use strict';
const L = (...ls) => ls;
const test = (name, ...lines) => ({ name, lines: [`def ${name}():`, ...lines.map((l) => `    ${l}`)] });

const S = [];
const add = (s) => S.push({ concept: 'lists-text', make: () => s.spec, ...s });

// ---------- full scenarios: gap, useless, escapes, trust

add({ key: 'lt-last-n', level: 1, spec: {
  title: 'last_n(xs, n) returns the last n items of a list, for any n from 0 up to its length.',
  fn: 'last_n',
  impl: L('def last_n(xs, n):', '    return xs[len(xs) - n:]'),
  mutants: [
    { id: 'negative', line: 1, text: '    return xs[-n:]' },
    { id: 'first', line: 1, text: '    return xs[:n]' },
    { id: 'one-less', line: 1, text: '    return xs[len(xs) - n + 1:]' },
  ],
  tests: [test('test_two', 'assert last_n([1, 2, 3, 4], 2) == [3, 4]'), test('test_all', 'assert last_n([5, 6], 2) == [5, 6]'), test('test_is_list', 'assert isinstance(last_n([1, 2, 3], 1), list)')],
  gap: { inputs: ['[1, 2, 3], 0', '[1, 2, 3, 4], 2', '[5, 6], 2', '[7, 8, 9], 3'], answer: 0, mutant: 'negative' },
  useless: 'test_is_list', escapes: 'negative', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Zero is a size too: ask what n = 0 does.',
} });

add({ key: 'lt-initials', level: 1, spec: {
  title: 'initials(name) returns the first letter of each word in a name, in capitals.',
  fn: 'initials',
  impl: L('def initials(name):', "    return ''.join(w[0].upper() for w in name.split())"),
  mutants: [
    { id: 'one-space', line: 1, text: "    return ''.join(w[0].upper() for w in name.split(' '))" },
    { id: 'no-upper', line: 1, text: "    return ''.join(w[0] for w in name.split())" },
    { id: 'first-only', line: 1, text: '    return name[0].upper()' },
  ],
  tests: [test('test_two_words', 'assert initials("ada lovelace") == "AL"'), test('test_capitals', 'assert initials("Grace Hopper") == "GH"'), test('test_is_text', 'assert isinstance(initials("alan turing"), str)')],
  gap: { inputs: ['" ada lovelace"', '"ada lovelace"', '"Grace Hopper"', '"tim"'], answer: 0, mutant: 'one-space' },
  useless: 'test_is_text', escapes: 'one-space', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Real input has stray spaces in it.',
} });

add({ key: 'lt-unique', level: 2, spec: {
  title: 'unique(xs) removes repeats from a list, keeping the first of each in its original order.',
  fn: 'unique',
  impl: L('def unique(xs):', '    seen = []', '    for x in xs:', '        if x not in seen:', '            seen.append(x)', '    return seen'),
  mutants: [
    { id: 'sorted', line: 5, text: '    return sorted(seen)' },
    { id: 'no-check', line: 3, text: '        if True:' },
    { id: 'drops-first', line: 5, text: '    return seen[1:]' },
  ],
  tests: [test('test_repeats', 'assert unique([1, 1, 2]) == [1, 2]'), test('test_single', 'assert unique([5]) == [5]'), test('test_not_longer', 'assert len(unique([2, 2, 3])) <= 3')],
  gap: { inputs: ['[3, 1, 3]', '[1, 1, 2]', '[5]', '[1, 2, 2]'], answer: 0, mutant: 'sorted' },
  useless: 'test_not_longer', escapes: 'sorted', trust: { verdict: 'no', reason: 'easy' },
  moral: 'Inputs already in order can never show whether order is kept.',
} });

add({ key: 'lt-count-word', level: 2, spec: {
  title: 'count_word(text, word) counts how often word appears as a whole word, ignoring capitals.',
  fn: 'count_word',
  impl: L('def count_word(text, word):', '    return text.lower().split().count(word.lower())'),
  mutants: [
    { id: 'substring', line: 1, text: '    return text.lower().count(word.lower())' },
    { id: 'case', line: 1, text: '    return text.split().count(word)' },
    { id: 'once', line: 1, text: '    return int(word.lower() in text.lower().split())' },
  ],
  tests: [test('test_twice', 'assert count_word("the cat and the hat", "the") == 2'), test('test_capital', 'assert count_word("The end", "the") == 1'), test('test_whole_number', 'assert isinstance(count_word("a cat", "cat"), int)')],
  gap: { inputs: ['"other theories", "the"', '"the cat and the hat", "the"', '"The end", "the"', '"dog days", "dog"'], answer: 0, mutant: 'substring' },
  useless: 'test_whole_number', escapes: 'substring', trust: { verdict: 'no', reason: 'easy' },
  moral: 'Test a word that hides inside another word.',
} });

add({ key: 'lt-chunks', level: 3, spec: {
  title: 'chunks(xs, size) splits a list into pieces of the given size; the last piece may be shorter.',
  fn: 'chunks',
  impl: L('def chunks(xs, size):', '    out = []', '    for i in range(0, len(xs), size):', '        out.append(xs[i:i + size])', '    return out'),
  mutants: [
    { id: 'drops-short', line: 2, text: '    for i in range(0, len(xs) - size + 1, size):' },
    { id: 'every-item', line: 2, text: '    for i in range(0, len(xs), 1):' },
    { id: 'one-short', line: 3, text: '        out.append(xs[i:i + size - 1])' },
  ],
  tests: [test('test_even', 'assert chunks([1, 2, 3, 4], 2) == [[1, 2], [3, 4]]'), test('test_count', 'assert len(chunks([1, 2, 3, 4, 5, 6], 3)) == 2'), test('test_lists', 'assert all(isinstance(c, list) for c in chunks([9, 8, 7, 6], 2))')],
  gap: { inputs: ['[1, 2, 3], 2', '[1, 2, 3, 4], 2', '[1, 2, 3, 4, 5, 6], 3', '[5, 6], 2'], answer: 0, mutant: 'drops-short' },
  useless: 'test_lists', escapes: 'drops-short', trust: { verdict: 'no', reason: 'easy' },
  moral: 'Lists that divide evenly never show you the leftover piece.',
} });

add({ key: 'lt-shorten', level: 2, spec: {
  title: 'shorten(text, limit) returns text unchanged if it fits in limit characters; otherwise its first limit - 3 characters and "...".',
  fn: 'shorten',
  impl: L('def shorten(text, limit):', '    if len(text) <= limit:', '        return text', '    return text[:limit - 3] + "..."'),
  mutants: [
    { id: 'strict', line: 1, text: '    if len(text) < limit:' },
    { id: 'too-long', line: 3, text: '    return text[:limit] + "..."' },
    { id: 'no-dots', line: 3, text: '    return text[:limit - 3]' },
  ],
  tests: [test('test_long', 'assert shorten("hello world", 8) == "hello..."'), test('test_length', 'assert len(shorten("abcdefghij", 6)) == 6'), test('test_fits', 'assert shorten("hi", 10) == "hi"')],
  gap: { inputs: ['"abcde", 5', '"hello world", 8', '"hi", 10', '"abcdef", 9'], answer: 0, mutant: 'strict' },
  useless: 'test_fits', escapes: 'strict', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Test the text that fits exactly.',
} });

add({ key: 'lt-median', level: 3, spec: {
  title: 'median(xs) returns the middle value of a non-empty list, or the average of the two middle values when its length is even.',
  fn: 'median',
  impl: L('def median(xs):', '    s = sorted(xs)', '    n = len(s)', '    if n % 2 == 1:', '        return s[n // 2]', '    return (s[n // 2 - 1] + s[n // 2]) / 2'),
  mutants: [
    { id: 'unsorted', line: 1, text: '    s = list(xs)' },
    { id: 'upper', line: 5, text: '    return s[n // 2]' },
    { id: 'odd-low', line: 4, text: '        return s[n // 2 - 1]' },
  ],
  tests: [test('test_odd', 'assert median([1, 2, 3]) == 2'), test('test_even', 'assert median([1, 2, 3, 4]) == 2.5'), test('test_all_same', 'assert median([4, 4, 4]) == 4')],
  gap: { inputs: ['[3, 1, 2]', '[1, 2, 3]', '[1, 2, 3, 4]', '[5, 9]'], answer: 0, mutant: 'unsorted' },
  useless: 'test_all_same', escapes: 'unsorted', trust: { verdict: 'no', reason: 'easy' },
  moral: 'Sorted test data never checks the sort.',
} });

add({ key: 'lt-rotate', level: 3, spec: {
  title: 'rotate(xs, k) moves the last k items of a list to the front; k may be larger than the list.',
  fn: 'rotate',
  impl: L('def rotate(xs, k):', '    if not xs:', '        return []', '    k = k % len(xs)', '    return xs[-k:] + xs[:-k]'),
  mutants: [
    { id: 'no-wrap', line: 3, text: '    k = min(k, len(xs))' },
    { id: 'left', line: 4, text: '    return xs[k:] + xs[:k]' },
    { id: 'no-guard', line: 1, text: '    if xs is None:' },
  ],
  tests: [test('test_one', 'assert rotate([1, 2, 3], 1) == [3, 1, 2]'), test('test_empty', 'assert rotate([], 2) == []'), test('test_same_items', 'assert sorted(rotate([1, 2, 3, 4], 2)) == [1, 2, 3, 4]')],
  gap: { inputs: ['[1, 2, 3], 4', '[1, 2, 3], 1', '[], 2', '[1, 2, 3], 3'], answer: 0, mutant: 'no-wrap' },
  useless: 'test_same_items', escapes: 'no-wrap', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Wrapping around is the part of a rotation that needs a test.',
} });

add({ key: 'lt-pad-id', level: 1, spec: {
  title: 'pad_id(n) writes a whole number with at least four digits, adding zeros in front.',
  fn: 'pad_id',
  impl: L('def pad_id(n):', '    return str(n).zfill(4)'),
  mutants: [
    { id: 'cuts', line: 1, text: '    return str(n).zfill(4)[-4:]' },
    { id: 'three', line: 1, text: '    return str(n).zfill(3)' },
    { id: 'spaces', line: 1, text: '    return str(n).rjust(4)' },
  ],
  tests: [test('test_small', 'assert pad_id(7) == "0007"'), test('test_two_digits', 'assert pad_id(42) == "0042"'), test('test_four_long', 'assert len(pad_id(1234)) == 4')],
  gap: { inputs: ['12345', '7', '42', '999'], answer: 0, mutant: 'cuts' },
  useless: 'test_four_long', escapes: 'cuts', trust: { verdict: 'no', reason: 'edge' },
  moral: '“At least four digits” needs a test with five.',
} });

// ---------- escapes and trust

add({ key: 'lt-palindrome', level: 2, spec: {
  title: 'is_palindrome(text) says whether text reads the same backward, ignoring capitals and spaces.',
  fn: 'is_palindrome',
  impl: L('def is_palindrome(text):', '    s = text.lower().replace(" ", "")', '    return s == s[::-1]'),
  mutants: [
    { id: 'case', line: 1, text: '    s = text.replace(" ", "")' },
    { id: 'spaces', line: 1, text: '    s = text.lower()' },
    { id: 'ends', line: 2, text: '    return s[0] == s[-1]' },
  ],
  tests: [test('test_level', 'assert is_palindrome("Level")'), test('test_not', 'assert not is_palindrome("abca")'), test('test_racecar', 'assert is_palindrome("racecar")')],
  escapes: 'spaces', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Every promise in the description needs a test, the spaces included.',
} });

add({ key: 'lt-merge', level: 3, spec: {
  title: 'merge(a, b) combines two sorted lists into one sorted list.',
  fn: 'merge',
  impl: L('def merge(a, b):', '    out = []', '    i = j = 0', '    while i < len(a) and j < len(b):', '        if a[i] <= b[j]:', '            out.append(a[i]); i += 1', '        else:', '            out.append(b[j]); j += 1', '    return out + a[i:] + b[j:]'),
  mutants: [
    { id: 'drops-b', line: 8, text: '    return out + a[i:]' },
    { id: 'drops-a', line: 8, text: '    return out + b[j:]' },
    { id: 'flipped', line: 4, text: '        if a[i] >= b[j]:' },
  ],
  tests: [test('test_interleave', 'assert merge([1, 4], [2, 3]) == [1, 2, 3, 4]'), test('test_b_first', 'assert merge([5, 6], [1, 2]) == [1, 2, 5, 6]')],
  escapes: 'drops-b', trust: { verdict: 'no', reason: 'edge' },
  moral: 'Whichever list runs out first, test the other one running out too.',
} });

add({ key: 'lt-flatten', level: 2, spec: {
  title: 'flatten(rows) joins a list of lists into one list, in order.',
  fn: 'flatten',
  impl: L('def flatten(rows):', '    return [x for row in rows for x in row]'),
  mutants: [
    { id: 'firsts', line: 1, text: '    return [row[0] for row in rows if row]' },
    { id: 'skip-last', line: 1, text: '    return [x for row in rows[:-1] for x in row]' },
    { id: 'skip-first', line: 1, text: '    return [x for row in rows[1:] for x in row]' },
  ],
  tests: [test('test_two_rows', 'assert flatten([[1, 2], [3]]) == [1, 2, 3]'), test('test_empty_row', 'assert flatten([[], [4, 5]]) == [4, 5]'), test('test_nothing', 'assert flatten([]) == []')],
  trust: { verdict: 'yes', reason: 'strong' },
  moral: 'Empty rows and an empty list are the tests that make a green run worth trusting.',
} });

// ---------- strongest

add({ key: 'lt-title-case', level: 1, spec: {
  title: 'title_case(text) makes the first letter of every word a capital and leaves the other letters alone.',
  fn: 'title_case',
  impl: L('def title_case(text):', '    return " ".join(w[:1].upper() + w[1:] for w in text.split(" "))'),
  mutants: [
    { id: 'first-word', line: 1, text: '    return text[:1].upper() + text[1:]' },
    { id: 'shouts', line: 1, text: '    return text.upper()' },
    { id: 'lowers-rest', line: 1, text: '    return text.title()' },
  ],
  tests: [test('test_one_word', 'assert title_case("cat") == "Cat"')],
  strongest: { candidates: [test('test_one_word', 'assert title_case("cat") == "Cat"'), test('test_two_words', 'assert title_case("big cat") == "Big Cat"'), test('test_inner_capital', 'assert title_case("big dataSet") == "Big DataSet"')] },
  moral: 'One word with a capital in the middle tells three bugs apart.',
} });

add({ key: 'lt-index-of-max', level: 2, spec: {
  title: 'index_of_max(xs) returns the position of the largest value in a list; if several tie, the first.',
  fn: 'index_of_max',
  impl: L('def index_of_max(xs):', '    return xs.index(max(xs))'),
  mutants: [
    { id: 'last-tie', line: 1, text: '    return len(xs) - 1 - xs[::-1].index(max(xs))' },
    { id: 'value', line: 1, text: '    return max(xs)' },
    { id: 'smallest', line: 1, text: '    return xs.index(min(xs))' },
  ],
  tests: [test('test_front', 'assert index_of_max([9, 1]) == 0')],
  strongest: { candidates: [test('test_front', 'assert index_of_max([9, 1]) == 0'), test('test_tie', 'assert index_of_max([3, 7, 7]) == 1'), test('test_zeros', 'assert index_of_max([0, 0]) == 0')] },
  moral: 'Ties are where “first” and “last” stop agreeing.',
} });

add({ key: 'lt-vowels', level: 2, spec: {
  title: 'vowels(text) counts the letters a, e, i, o and u, capitals included (y does not count).',
  fn: 'vowels',
  impl: L('def vowels(text):', '    return sum(1 for c in text.lower() if c in "aeiou")'),
  mutants: [
    { id: 'case', line: 1, text: '    return sum(1 for c in text if c in "aeiou")' },
    { id: 'with-y', line: 1, text: '    return sum(1 for c in text.lower() if c in "aeiouy")' },
    { id: 'first', line: 1, text: '    return int(text[:1].lower() in "aeiou")' },
  ],
  tests: [test('test_banana', 'assert vowels("banana") == 3')],
  strongest: { candidates: [test('test_banana', 'assert vowels("banana") == 3'), test('test_apple', 'assert vowels("Apple") == 2'), test('test_only_my_eye', 'assert vowels("Only my eye") == 3')] },
  moral: 'One test with a capital and a y beats three tests of banana.',
} });

add({ key: 'lt-pairs', level: 3, spec: {
  title: 'pairs(xs) returns each pair of neighbors in a list, overlapping: [1, 2, 3] gives (1, 2) and (2, 3).',
  fn: 'pairs',
  impl: L('def pairs(xs):', '    return list(zip(xs, xs[1:]))'),
  mutants: [
    { id: 'separate', line: 1, text: '    return list(zip(xs[::2], xs[1::2]))' },
    { id: 'wraps', line: 1, text: '    return list(zip(xs, xs[1:] + xs[:1]))' },
    { id: 'backward', line: 1, text: '    return list(zip(xs[1:], xs))' },
  ],
  tests: [test('test_two', 'assert pairs([1, 2]) == [(1, 2)]')],
  strongest: { candidates: [test('test_two', 'assert pairs([1, 2]) == [(1, 2)]'), test('test_three', 'assert pairs([1, 2, 3]) == [(1, 2), (2, 3)]'), test('test_one', 'assert pairs([5]) == []')] },
  moral: 'Two items can’t tell overlapping pairs from separate ones.',
} });

// ---------- order and shared state

add({ key: 'lt-todo', level: 1, spec: {
  title: 'add_task(name) adds a task to a shared to-do list and returns how many tasks there are.',
  fn: 'add_task', setup: L('tasks = []'),
  impl: L('def add_task(name):', '    tasks.append(name)', '    return len(tasks)'),
  tests: [test('test_starts_empty', 'assert tasks == []'), test('test_first', 'assert add_task("shop") == 1'), test('test_second', 'assert add_task("cook") == 2')],
  alone: 'test_second', trust: { verdict: 'no', reason: 'shared' },
  moral: 'Each test should build the list it checks.',
} });

add({ key: 'lt-log', level: 2, spec: {
  title: 'note(message) adds a message in capitals to a shared log and returns the whole log, joined by " | ".',
  fn: 'note', setup: L('log = []'),
  impl: L('def note(message):', '    log.append(message.upper())', '    return " | ".join(log)'),
  tests: [test('test_clean', 'assert log == []'), test('test_one', 'assert note("start") == "START"'), test('test_two', 'assert note("stop") == "START | STOP"')],
  alone: 'test_two', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A log remembers every test that wrote to it.',
} });

add({ key: 'lt-cache', level: 3, spec: {
  title: 'word_length(word) returns the length of a word, remembering each answer in a shared cache.',
  fn: 'word_length', setup: L('cache = {}'),
  impl: L('def word_length(word):', '    if word not in cache:', '        cache[word] = len(word)', '    return cache[word]'),
  tests: [test('test_length', 'assert word_length("tree") == 4'), test('test_remembers', 'assert "tree" in cache'), test('test_new_word', 'assert word_length("sky") == 3')],
  alone: 'test_remembers', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A test of the cache must fill the cache itself.',
} });

add({ key: 'lt-tally', level: 2, spec: {
  title: 'tally(word) adds one to a shared count for the word, ignoring capitals, and returns the new count.',
  fn: 'tally', setup: L('counts = {}'),
  impl: L('def tally(word):', '    w = word.lower()', '    counts[w] = counts.get(w, 0) + 1', '    return counts[w]'),
  tests: [test('test_first', 'assert tally("Yes") == 1'), test('test_other', 'assert tally("no") == 1'), test('test_again', 'assert tally("YES") == 2')],
  alone: 'test_again', trust: { verdict: 'no', reason: 'shared' },
  moral: 'A count of 2 means some other test counted 1.',
} });

module.exports = { key: 'lists-text', concept: 'lists-text', weeks: 4, review: true, SCENARIOS: S };
