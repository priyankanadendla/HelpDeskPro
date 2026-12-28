const test = require('node:test');
const assert = require('node:assert/strict');
const { encodeCursor, decodeCursor } = require('../src/opaqueCursor');
test('round-trips cursor values through opaque base64url tokens', () => {
  const token = encodeCursor({ id: 42, createdAt: '2026-02-01' });
  assert.deepEqual(decodeCursor(token), { valid: true, value: { id: 42, createdAt: '2026-02-01' } });
});
test('rejects malformed, unexpected and non-scalar cursor values', () => {
  assert.equal(decodeCursor('%%%').valid, false);
  assert.equal(decodeCursor(encodeCursor({ password: 'secret' })).valid, false);
  assert.equal(decodeCursor(encodeCursor({ id: { nested: true } })).valid, false);
});