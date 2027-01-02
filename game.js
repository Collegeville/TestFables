// TestFables: when can you trust a green checkmark? Built on FablesCore: this file supplies the
// settings, the drawing of each question (the code, its tests, the choices) and the checker.

(function () {
  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'onclick') node.addEventListener('click', v);
      else if (k === 'disabled') node.disabled = true;
      else node.setAttribute(k, v);
    }
    for (const c of children.flat()) if (c != null && c !== false) node.append(c);
    return node;
  }

  // tabindex lets keyboard users scroll a long line sideways.
  const codeBlock = (lines, label, cls = '') => el('pre', { class: `tf-code ${cls}`, 'aria-label': label, tabindex: '0' }, lines.join('\n'));

  // ---------- the code under test and its tests

  function contextFor(puzzle) {
    const c = puzzle.context;
    // When the tests themselves are the choices, they are drawn as buttons below, not here.
    const testsAreChoices = puzzle.choices.some((x) => x.test);
    const parts = [el('p', { class: 'tf-title' }, c.title)];
    if (c.requests) parts.push(el('h3', { class: 'tf-head' }, 'What the user asked for'), el('ol', { class: 'tf-requests' }, c.requests.map((t) => el('li', {}, t))));
    if (c.code.length) parts.push(el('h3', { class: 'tf-head' }, 'The code'), codeBlock(c.code, 'The code under test'));
    if (c.setup && c.setup.length) parts.push(el('h3', { class: 'tf-head' }, 'Shared by the tests'), codeBlock(c.setup, 'State the tests share', 'tf-setup'));
    if (puzzle.kind === 'alone') {
      parts.push(el('p', { class: 'tf-note' }, 'Run together, each test picks up whatever the one before it left here. Run on its own, a test starts from exactly this.'),
        el('h3', { class: 'tf-head' }, 'The tests, in the order they run'));
    }
    if (!testsAreChoices && c.tests.length) {
      parts.push(el('h3', { class: 'tf-head' }, 'The tests'), el('div', { class: 'tf-tests' }, c.tests.map((t) => codeBlock(t.lines, `Test ${t.name}`, 'tf-test'))));
    }
    if (c.green) parts.push(el('p', { class: 'tf-green', role: 'note' }, el('span', { 'aria-hidden': 'true' }, '✓ '), `All ${c.tests.length} tests pass`));
    return parts;
  }

  // ---------- the choices

  function choicesFor(puzzle, play) {
    const tests = Object.fromEntries(puzzle.context.tests.map((t) => [t.name, t]));
    const mono = ['gap', 'escapes', 'build'].includes(puzzle.kind);
    // Order questions depend on which test runs first, so their tests are drawn in the order they
    // run, whatever order the bank stores them in. Each keeps its stored number, which is what
    // `answer` and saved results use.
    const runsAt = (c) => puzzle.context.tests.findIndex((t) => t.name === c.test);
    const shown = puzzle.choices.map((c, i) => ({ c, i }));
    if (puzzle.kind === 'alone') shown.sort((a, b) => runsAt(a.c) - runsAt(b.c));
    const items = shown.map(({ c, i }) => {
      const tried = play.answers.includes(i);
      const reveal = play.done && i === puzzle.answer;
      const lines = c.lines ?? (c.test ? tests[c.test].lines : null);
      const content = lines ? el('pre', {}, lines.join('\n')) : el('span', { class: mono ? 'tf-mono' : 'tf-text' }, c.label);
      return el('li', {}, el('button', {
        type: 'button',
        class: `tf-option${lines ? ' is-code' : ''}${reveal ? ' is-answer' : tried ? ' tried' : ''}`,
        disabled: play.done || tried,
        'aria-label': `${c.label}${reveal ? ', the answer' : tried ? ', already tried' : ''}`,
        onclick: () => play.submit(i),
      }, content));
    });
    const two = ['trust', 'ready'].includes(puzzle.kind);
    return el('ul', { class: `tf-options${two ? ' tf-pair' : ''}`, 'aria-label': 'Choices' }, items);
  }

  Fables.start({
    game: {
      id: 'testfables',
      name: 'TestFables',
      tagline: 'When can you trust a green checkmark?',
      icon: 'icons/icon.svg',
      color: '#6d28d9',
      colorDark: '#c4b5fd',
      year: 2026,
      maxAttempts: 2,
      url: 'https://collegeville.github.io/TestFables/',
      feedbackUrl: 'https://github.com/Collegeville/TestFables/issues/new?title=Puzzle%20{id}%20({serial})', // problem reports, from every puzzle
      version: window.TESTFABLES_BANK.version, // stamped by the publish; none when opened from disk
      conceptLabels: {
        expected: 'What a test checks',
        edges: 'Edge cases',
        'cannot-fail': 'Tests that cannot fail',
        independence: 'Order and shared state',
        numerical: 'Numbers and tolerances',
        acceptance: 'What the user asked for',
        'lists-text': 'Lists and text',
        conditions: 'Conditions and missing values',
        errors: 'Errors and bad input',
      },
      help: `
        <h2>How to play</h2>
        <p>Each day brings a small Python function and the tests written for it. The tests pass. Your job is to judge how much that green checkmark is worth:</p>
        <ul>
          <li><strong>Gap:</strong> which new test would catch a bug the others miss?</li>
          <li><strong>Proof:</strong> which test would still pass even if the code were broken?</li>
          <li><strong>Escape:</strong> which likely bug would slip past every test?</li>
          <li><strong>Strongest:</strong> which single test catches the most bugs?</li>
          <li><strong>Trust:</strong> would you trust this run, and why?</li>
          <li><strong>Covers, Missing, Add, Unasked, Wrong build, Ready:</strong> do the tests check what the user asked for, all of it, and nothing else?</li>
          <li><strong>Order:</strong> which test only passes because another ran first?</li>
        </ul>
        <p>Monday is the gentlest; the week climbs to a Sunday capstone with three questions about one suite. Every answer is tap only, and you get two tries.</p>
        <p>Nothing here is asserted: every test was run against the correct code and against planted bugs, and on its own, to check each answer.</p>
        <p>TestFables is part of the Fables family of games, which keep people sharp at the skills AI now does quickly, so they can still judge its work.</p>`,
      about: `
        <h2>Why these puzzles</h2>
        <p>TestFables is a daily puzzle about trusting test results. Each day shows a small function and the tests written for it. The tests pass; the question is what that green checkmark is worth.</p>
        <h2>Why now</h2>
        <p>AI writes tests as easily as it writes code, and a suite that passes is not always a suite that checks. Tests can miss the awkward cases, assert nothing, depend on each other, or check something no one asked for. Knowing when to trust a green run is how people stay in charge of software that machines increasingly write.</p>
        <p>A test earns trust only when a wrong version would fail it.</p>
        <h2>What you'll learn</h2>
        <ol>
          <li><strong>What a test checks:</strong> and what a passing result actually proves.</li>
          <li><strong>Edge cases:</strong> empty, zero, boundaries and awkward inputs, where bugs cluster.</li>
          <li><strong>Tests that can't fail:</strong> assertions that compare a value with itself, or check nothing at all.</li>
          <li><strong>Independence:</strong> tests that pass only because another test ran first.</li>
          <li><strong>Numbers:</strong> tolerances, rounding, and inputs where arithmetic surprises people.</li>
          <li><strong>Acceptance:</strong> whether the tests check what the user asked for, all of it and nothing else.</li>
        </ol>`,
    },

    bank: window.TESTFABLES_BANK,

    render(puzzle, area, play) {
      area.append(...contextFor(puzzle), el('p', { class: 'tf-prompt' }, puzzle.prompt), choicesFor(puzzle, play));
    },

    check(puzzle, answer) {
      return answer === puzzle.answer ? { correct: true, mark: 'hit' } : { correct: false, mark: 'miss' };
    },
  });
})();
