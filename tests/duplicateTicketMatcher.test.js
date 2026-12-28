const test = require('node:test');
const assert = require('node:assert/strict');
const { similarity, findPossibleDuplicates } = require('../src/duplicateTicketMatcher');
test('computes token Jaccard similarity independent of word order', () => {
  assert.equal(similarity('VPN access fails', 'fails VPN access'), 1);
  assert.equal(similarity('alpha', 'beta'), 0);
});
test('ranks likely duplicates and applies threshold', () => {
  const results = findPossibleDuplicates({ title: 'VPN access fails' }, [
    { id: 2, title: 'Printer offline' }, { id: 1, title: 'VPN access fails again' }
  ], 0.2);
  assert.equal(results[0].ticket.id, 1);
  assert.equal(results.some((item) => item.ticket.id === 2), false);
});