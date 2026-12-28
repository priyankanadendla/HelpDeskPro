const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBySchema } = require('../src/ticketFieldSchema');
test('validates required fields, enum values and normalized dates', () => {
  const result = validateBySchema({ title: ' VPN issue ', description: 'Cannot connect to VPN', category: 'Network', dueAt: '2026-05-01' });
  assert.equal(result.valid, true);
  assert.equal(result.value.title, 'VPN issue');
  assert.equal(result.value.dueAt, '2026-05-01T00:00:00.000Z');
});
test('reports unknown, missing and invalid values', () => {
  const result = validateBySchema({ title: 'x', unexpected: true });
  assert.equal(result.valid, false);
  assert.ok(result.errors.title && result.errors.description && result.errors.unexpected);
});