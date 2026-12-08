// The pools, in the order they were added. Append only: a pool's weeks follow the ones before it,
// so reordering or removing a pool would change puzzles that are already published.
'use strict';
const POOLS = [
  require('./numerical.js'),
  require('./acceptance.js'),
  require('./lists-text.js'),
  require('./conditions.js'),
  require('./errors.js'),
];
module.exports = { POOLS };
