const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeFeedback } = require('../src/routes/knowledgeFeedback');
test('knowledge feedback accepts boolean votes and trims comments', () => {
  assert.deepEqual(normalizeFeedback({ helpful: true, comment: '  useful  ' }), { helpful: 1, comment: 'useful' });
});
test('knowledge feedback rejects invalid votes and oversized comments', () => {
  assert.equal(normalizeFeedback({ helpful: 'yes' }), null);
  assert.equal(normalizeFeedback({ helpful: false, comment: 'x'.repeat(501) }), null);
});
