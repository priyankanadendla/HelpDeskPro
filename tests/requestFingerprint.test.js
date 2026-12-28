const test = require('node:test');
const assert = require('node:assert/strict');
const { stableSerialize, createRequestFingerprint } = require('../src/requestFingerprint');
test('serializes object keys deterministically while preserving array order', () => {
  assert.equal(stableSerialize({ b: 2, a: 1 }), stableSerialize({ a: 1, b: 2 }));
  assert.notEqual(stableSerialize([1, 2]), stableSerialize([2, 1]));
});
test('fingerprints are stable and scoped by method, route and identity', () => {
  const first = createRequestFingerprint({ a: 1 }, { method: 'post', route: '/tickets/', identity: 'u1' });
  assert.equal(first, createRequestFingerprint({ a: 1 }, { method: 'POST', route: '/tickets', identity: 'u1' }));
  assert.notEqual(first, createRequestFingerprint({ a: 1 }, { method: 'POST', route: '/tickets', identity: 'u2' }));
});