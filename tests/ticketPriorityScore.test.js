const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreTicket } = require('../src/ticketPriorityScore');
test('scores high-impact urgent VIP tickets above routine tickets', () => {
  const high = scoreTicket({ urgency: 5, impact: 5, ageDays: 5, vip: true });
  const low = scoreTicket({ urgency: 1, impact: 1, ageDays: 0, vip: false });
  assert.ok(high.score > low.score);
  assert.equal(high.priority, 'Urgent');
});
test('rejects invalid weights and missing tickets', () => {
  assert.throws(() => scoreTicket(null), TypeError);
  assert.throws(() => scoreTicket({}, { weights: { urgency: -1 } }), TypeError);
});