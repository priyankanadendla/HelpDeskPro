const test = require('node:test');
const assert = require('node:assert/strict');
const { planEscalation } = require('../src/escalationPlanner');
test('selects the highest reached escalation stage and next target', () => {
  const result = planEscalation(75);
  assert.equal(result.level, 2);
  assert.equal(result.notify, 'manager');
  assert.equal(result.next.level, 3);
  assert.equal(result.overdueMinutes, 15);
});
test('rejects invalid elapsed time and malformed stages', () => {
  assert.throws(() => planEscalation(-1), RangeError);
  assert.throws(() => planEscalation(10, [{ afterMinutes: -1, level: 0, notify: 'x' }]));
});