const test = require('node:test');
const assert = require('node:assert/strict');
const { assignNext } = require('../src/roundRobinAssignment');
test('cycles through available agents and skips inactive ones', () => {
  const agents = [{ id: 1 }, { id: 2, active: false }, { id: 3 }];
  const a = assignNext(agents, 0), b = assignNext(agents, a.nextCursor);
  assert.equal(a.agent.id, 1);
  assert.equal(b.agent.id, 3);
});
test('supports preferred agent and empty eligible pool', () => {
  assert.equal(assignNext([{ id: 1 }, { id: 2 }], 0, { preferredId: 2 }).agent.id, 2);
  assert.equal(assignNext([{ id: 1, available: false }]).agent, null);
});