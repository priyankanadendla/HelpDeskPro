const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveNotificationChannels, canNotify } = require('../src/notificationPreferences');
test('uses defaults and applies per-event overrides', () => {
  const prefs = { defaults: { email: true, inApp: true }, events: { assigned: { email: false, sms: true } } };
  assert.deepEqual(resolveNotificationChannels(prefs, 'assigned'), ['inApp', 'sms']);
});
test('rejects unknown channels', () => {
  assert.equal(canNotify({ defaults: { email: true } }, 'created', 'push'), false);
});