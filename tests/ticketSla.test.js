const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveUpdatedDueAt } = require('../src/ticketSla');

test('priority changes recalculate the deadline while unrelated updates preserve it', () => {
  const oldDue = '2026-01-01T12:00:00.000Z';
  const existing = { priority: 'Low', due_at: oldDue };
  assert.equal(resolveUpdatedDueAt(existing, 'Low'), oldDue);
  assert.equal(resolveUpdatedDueAt(existing, 'High', new Date('2026-01-01T00:00:00.000Z')), '2026-01-01T08:00:00.000Z');
});
