const test = require('node:test');
const assert = require('node:assert/strict');
const { businessMinutesBetween } = require('../src/businessCalendar');
test('counts only the overlap with weekday business hours', () => {
  assert.equal(businessMinutesBetween('2026-01-05T08:00:00', '2026-01-05T18:00:00'), 480);
});
test('excludes weekends and configured holidays', () => {
  assert.equal(businessMinutesBetween('2026-01-09T09:00:00', '2026-01-12T17:00:00', { holidays: ['2026-01-12'] }), 480);
  assert.throws(() => businessMinutesBetween('bad', 'also bad'));
});