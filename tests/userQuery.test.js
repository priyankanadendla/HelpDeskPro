const test = require('node:test');
const assert = require('node:assert/strict');
const { parseUserQuery } = require('../src/userQuery');

test('admin user search trims valid input and rejects oversized terms', () => {
  assert.deepEqual(parseUserQuery({ q: '  priya ' }), { valid: true, errors: {}, search: 'priya' });
  assert.equal(parseUserQuery({ q: 'x'.repeat(81) }).valid, false);
});
