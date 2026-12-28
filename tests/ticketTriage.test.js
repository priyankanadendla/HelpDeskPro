const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreTicket, rankTickets } = require('../src/ticketTriage');

const now = new Date('2026-12-28T12:00:00.000Z');
const base = {
  id: 1, title: 'Login issue', description: 'Cannot log in',
  category: 'Software', priority: 'Medium', status: 'Open',
  assigned_to: 'agent@example.com',
  created_at: '2026-12-27T12:00:00.000Z',
  updated_at: '2026-12-27T12:00:00.000Z',
  due_at: '2026-12-30T12:00:00.000Z'
};

test('overdue critical and unassigned tickets receive actionable reasons', () => {
  const result = scoreTicket({
    ...base, priority: 'Critical', assigned_to: '',
    due_at: '2026-12-28T10:00:00.000Z'
  }, now);
  assert.ok(result.triage_score >= 125);
  assert.ok(result.triage_reasons.includes('SLA overdue'));
  assert.ok(result.triage_reasons.includes('Unassigned'));
});

test('tickets due soon rank ahead of ordinary queue items', () => {
  const urgent = { ...base, id: 2, due_at: '2026-12-28T14:00:00.000Z' };
  const ordinary = { ...base, id: 3, due_at: '2026-12-30T12:00:00.000Z' };
  const ranked = rankTickets([ordinary, urgent], now);
  assert.deepEqual(ranked.map((item) => item.id), [2, 3]);
  assert.ok(ranked[0].triage_reasons.includes('SLA due within four hours'));
});

test('long-running idle tickets accumulate aging signals', () => {
  const result = scoreTicket({
    ...base, created_at: '2026-12-01T12:00:00.000Z',
    updated_at: '2026-12-24T12:00:00.000Z'
  }, now);
  assert.ok(result.triage_reasons.includes('Long-running ticket'));
  assert.ok(result.triage_reasons.includes('No recent update'));
  assert.equal(result.age_days, 27);
});

test('ranking is stable by id when scores tie', () => {
  const ranked = rankTickets([{ ...base, id: 9 }, { ...base, id: 4 }], now);
  assert.deepEqual(ranked.map((item) => item.id), [4, 9]);
});

test('invalid input is rejected and malformed dates do not crash scoring', () => {
  assert.throws(() => rankTickets(null), /array/);
  const result = scoreTicket({ ...base, created_at: 'not-a-date', updated_at: 'bad', due_at: 'bad' }, now);
  assert.equal(result.age_days, 0);
  assert.equal(result.idle_days, 0);
});
