const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeSkills, rankAgents } = require('../src/agentSkillRouting');

test('normalizes skill names, trims whitespace and removes case-insensitive duplicates', () => {
  assert.deepEqual(normalizeSkills([' Network ', 'network', 'JavaScript']), ['Network', 'JavaScript']);
});

test('rejects invalid skill payloads and oversized skill names', () => {
  assert.equal(normalizeSkills('network'), null);
  assert.equal(normalizeSkills(['x']), null);
  assert.equal(normalizeSkills(['a'.repeat(41)]), null);
  assert.equal(normalizeSkills(Array.from({ length: 21 }, (_, i) => `skill ${i}`)), null);
});

test('ranks exact skill match and availability ahead of workload-only candidates', () => {
  const ranked = rankAgents([
    { id: 1, name: 'Asha', email: 'asha@example.test', availability: 'busy', openTickets: 0, skills: ['Network'] },
    { id: 2, name: 'Bala', email: 'bala@example.test', availability: 'available', openTickets: 2, skills: ['Hardware'] },
    { id: 3, name: 'Charan', email: 'charan@example.test', availability: 'available', openTickets: 1, skills: ['network'] }
  ], 'Network');
  assert.equal(ranked[0].id, 3);
  assert.deepEqual(ranked[0].matchingSkills, ['network']);
  assert.equal(ranked[0].score, 99);
});

test('returns stable ordering for equal scores and handles empty pools', () => {
  const ranked = rankAgents([
    { id: 2, name: 'Bala', availability: 'available', openTickets: 0, skills: [] },
    { id: 1, name: 'Asha', availability: 'available', openTickets: 0, skills: [] }
  ], 'Other');
  assert.deepEqual(ranked.map((agent) => agent.name), ['Asha', 'Bala']);
  assert.deepEqual(rankAgents([], 'Other'), []);
});

test('does not mutate the supplied agent records', () => {
  const agents = [{ id: 1, name: 'Asha', availability: 'available', openTickets: 0, skills: ['Network'] }];
  const before = structuredClone(agents);
  rankAgents(agents, 'Network');
  assert.deepEqual(agents, before);
});
