const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePreferences } = require('../src/routes/notificationPreferences');
test('notification preferences accept only supported boolean fields', () => {
  assert.deepEqual(normalizePreferences({ comments: false }), { comments: 0 });
  assert.equal(normalizePreferences({ comments: 'false' }), null);
  assert.equal(normalizePreferences({ unknown: true }), null);
});
