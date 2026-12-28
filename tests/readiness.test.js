const test = require('node:test');
const assert = require('node:assert/strict');
const { checkDatabaseReady } = require('../src/readiness');

test('readiness probe reports database availability without leaking errors', () => {
  assert.deepEqual(checkDatabaseReady({ prepare: () => ({ get: () => ({ ready: 1 }) }) }), { ready: true });
  assert.deepEqual(checkDatabaseReady({ prepare: () => { throw new Error('secret connection details'); } }), { ready: false });
});
