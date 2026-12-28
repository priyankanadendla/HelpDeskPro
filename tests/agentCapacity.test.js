const test = require('node:test');
const assert = require('node:assert/strict');
const { scoreAgent, rankAgents } = require('../src/agentCapacity');
test('penalizes active and urgent workload and excludes unavailable agents', () => {
  assert.ok(scoreAgent({ openTickets: 2, urgentTickets: 0 }).score > scoreAgent({ openTickets: 8, urgentTickets: 2 }).score);
  assert.equal(scoreAgent({ openTickets: 0, available: false }).eligible, false);
});
test('ranks eligible agents by remaining capacity', () => {
  const ranked = rankAgents([{ id: 1, openTickets: 8 }, { id: 2, openTickets: 2 }, { id: 3, openTickets: 12 }]);
  assert.deepEqual(ranked.map((item) => item.agent.id), [2, 1]);
});