# TestFables

When can you trust a green checkmark? A daily puzzle about reading a test suite the way a careful reviewer would: what it checks, what it misses, and whether "all tests pass" means anything. Part of the Fables family, built on [FablesCore](https://github.com/Collegeville/FablesCore).

> **Spoiler notice:** the puzzles and their answers are open content, and you're welcome to browse them. Reading ahead will spoil your own fun, so play first: [play TestFables](https://collegeville.github.io/TestFables/).

## How it plays

Each day shows a small Python function and the tests written for it. The tests pass. The questions:

| Label | Asks |
| --- | --- |
| Gap | Which new call, added as a test, would catch a bug the others miss? |
| Proof | Which test would still pass even if the code were broken? |
| Escape | Which likely bug would slip past every test? |
| Strongest | Which single test catches the most likely bugs? |
| Trust / Why | Would you trust this green run? Then: what is the main reason? |
| Order | Which test passes only because another test ran first? |

The week climbs: Monday Gap, Tuesday Proof, Wednesday Escape, Thursday Strongest, Friday Trust (two parts), Saturday Order, and a Sunday capstone with three questions (Proof, Escape, Gap) about one suite: find the bug that slips through, then the test that would catch it. Every answer is a tap; two tries per question (one for the trust verdict, since it has two choices). Every day ends with a one-line moral.

## Nothing is asserted: every answer is run

`tools/scenarios.js` holds small functions, each with a few realistic planted bugs ("mutants") and a test suite with a designed weakness. `tools/build-bank.js` runs every suite with `tools/runner.py` against the correct code and every mutant, and each test on its own, and stops with an error if a question's answer does not hold:

- **Gap:** the suite passes with the planted bug; the right call gives a different answer with the bug; every other choice is already tested or gives the same answer either way.
- **Proof:** the chosen test passes against every planted bug; every other test catches at least one.
- **Escape:** exactly one planted bug passes the whole suite.
- **Strongest:** the chosen test catches strictly more planted bugs than any other.
- **Order:** the suite passes in order, and exactly the chosen test fails when run alone. The game draws these tests in the order they run.
- **Trust:** "don't trust it yet" exactly when some planted bug passes the suite or some test fails alone.

The checks caught two design errors while the bank was being built: a test I meant to pass alone did not, and a "useless test" did not make its suite untrustworthy, because the other tests caught every bug.

## The bank

`node tools/build-bank.js` (a few seconds) writes `puzzles/bank.js`. With every pool below, it now holds 154 days of daily puzzles, from 2026-11-23 through 2027-04-25, and 142 Unlimited questions. The first edition is four weeks of daily puzzles (28 days, 40 questions) and 60 Unlimited questions across four concepts: what a test checks, edge cases, tests that cannot fail, and order and shared state. No scenario appears twice in a week.

Later material comes in **pools**, one file each in `tools/pools/`. A pool is drawn only from its own scenarios and adds four weeks of daily puzzles after the ones before it, plus Unlimited puzzles at the end of that list, so adding a pool never changes an earlier puzzle (`test/fixtures/bank-v1.json` pins the first edition). Open `review.html` from Finder to read the flagged ones with their answers. Pools so far:

1. **Numerical:** tolerances, rounding, and inputs where arithmetic surprises people. Marked for review.
2. **Acceptance:** does the suite test what the user asked for, all of it, and nothing else? Each request has a version of the code that breaks it and nothing else, so “no test checks this” is something the build runs. Marked for review.
3. **Lists and text:** slices off by one, empty and exact-fit inputs, duplicates, order, ties, capitals and stray spaces. Marked for review.
4. **Conditions and missing values:** cutoffs, branch order, “and” against “or”, zero and negative numbers, None, empty text and missing keys. Marked for review.
5. **Errors and bad input** (two weeks, added 2026-12-08 from the Course Fables CS1 dry run): functions that should refuse bad input (an age, a quantity, a port, a password, a withdrawal, lines read from a file) and suites that never check that they do. The planted bugs accept bad input quietly, return 0 where a failure should look like a failure, or raise the wrong error under a test that catches any error at all; two order puzzles share an error log and a retry counter. A test that expects an error passes only if the call raises it. `test/fixtures/bank-v2.json` pins every puzzle before this pool. Marked for review.

## Phases

- **Phase 1:** unit tests of small functions: assertions, edge cases, tests that cannot fail, test independence.
- **Phase 2:** numerical tests (tolerances, and when comparing floats exactly is wrong) and acceptance tests (does the suite test what the user asked for), then lists and text, conditions and missing values, and errors and bad input. Added as pools (above).

## Preview

In GitHub Desktop, choose **Repository > Show in Finder** and double-click `index.html`. Add `?date=2026-11-27` to the address for a trust day, or `?date=2026-11-29` for a Sunday capstone.

## Publishing and FablesCore

As for the other Fables games: `.github/workflows/publish.yml` tests, builds `dist/` with only daily puzzles through today, and deploys to GitHub Pages every day and on every push to `main` (one-time setup: **Settings > Pages**, source **GitHub Actions**). The `fables-core` folder is FablesCore, kept current by the **Update FablesCore** workflow (one-time setup: **Settings > Actions > General**, allow Actions to create pull requests).

## Tests

`npm test` (Node 20 or later and python3): the runner tells passing, failing, crashing and order-dependent tests apart; the committed bank is what the builder makes; every question is well formed; answers are spread across positions; no scenario repeats within a week; and the published site holds only puzzles through today.

## License

Code is under the [MIT License](LICENSE). Documents, written content, images, audio, and video are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see [LICENSE-CONTENT](LICENSE-CONTENT). © 2026 Michael A. Heroux.

## Image policy

No photos or likenesses of any real person, living or dead, appear in this repo or on anything built from it. All images are created together with Claude, so Michael A. Heroux owns them and they are licensed CC BY 4.0. The only exception is Michael himself: his standard professional portrait and an occasional informal photo. Any other exception needs Michael's explicit approval for that specific case. Future contributors, including AI coding sessions, must follow this policy.
