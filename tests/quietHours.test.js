const test = require('node:test');
const assert = require('node:assert/strict');
const { isWithinQuietHours, shouldDeliverNotification } = require('../src/quietHours');
test('supports normal and overnight quiet-hour windows', () => {
  assert.equal(isWithinQuietHours('13:00', '12:00', '14:00'), true);
  assert.equal(isWithinQuietHours('23:30', '22:00', '07:00'), true);
  assert.equal(isWithinQuietHours('08:00', '22:00', '07:00'), false);
});
test('delivers when disabled and rejects invalid clock values', () => {
  assert.equal(shouldDeliverNotification({ enabled: false, start: '22:00', end: '07:00' }, '23:00'), true);
  assert.throws(() => isWithinQuietHours('25:00', '22:00', '07:00'));
});