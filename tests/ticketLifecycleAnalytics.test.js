const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeLifecycle, percentile } = require('../src/ticketLifecycleAnalytics');
test('summarizes response, resolution and reopen events chronologically', () => {
  const result = summarizeLifecycle([
    { type: 'status', value: 'Open', at: '2026-01-01T10:00:00Z' },
    { type: 'agent_reply', at: '2026-01-01T10:15:00Z' },
    { type: 'status', value: 'Resolved', at: '2026-01-01T11:00:00Z' },
    { type: 'status', value: 'Open', at: '2026-01-01T11:10:00Z' }
  ]);
  assert.equal(result.firstResponseMinutes, 15);
  assert.equal(result.resolutionMinutes, 60);
  assert.equal(result.reopened, 1);
});
test('ignores malformed timestamps and calculates interpolated percentile', () => {
  assert.equal(summarizeLifecycle([{ type: 'comment', at: 'bad' }]).eventCount, 0);
  assert.equal(percentile([10, 20, 30], 50), 20);
  assert.equal(percentile([], 50), null);
});