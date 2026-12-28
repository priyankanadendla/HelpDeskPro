const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeIncident, aggregateIncidents } = require('../src/incidentMetrics');
test('calculates incident detection, mitigation and resolution durations', () => {
  const result = summarizeIncident({ startedAt: '2026-01-01T10:00:00Z', detectedAt: '2026-01-01T10:05:00Z', mitigatedAt: '2026-01-01T10:20:00Z', resolvedAt: '2026-01-01T11:00:00Z', affectedUsers: 25, severity: 'SEV2' });
  assert.equal(result.timeToDetectMinutes, 5);
  assert.equal(result.timeToResolveMinutes, 60);
  assert.equal(result.status, 'resolved');
});
test('aggregates open and resolved incidents and rejects invalid timelines', () => {
  const result = aggregateIncidents([{ startedAt: '2026-01-01T10:00:00Z', affectedUsers: 10 }, { startedAt: '2026-01-01T10:00:00Z', resolvedAt: '2026-01-01T11:00:00Z', affectedUsers: 5 }]);
  assert.equal(result.open, 1);
  assert.equal(result.totalAffectedUsers, 15);
  assert.throws(() => summarizeIncident({ startedAt: '2026-01-02', resolvedAt: '2026-01-01' }));
});