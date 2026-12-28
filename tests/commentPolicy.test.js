const test = require('node:test');
const assert = require('node:assert/strict');
const { canManageComment } = require('../src/commentPolicy');

test('comment owners and support staff can manage comments', () => {
  const comment = { user_id: 12 };
  assert.equal(canManageComment({ id: 12, role: 'user' }, comment), true);
  assert.equal(canManageComment({ id: 13, role: 'agent' }, comment), true);
  assert.equal(canManageComment({ id: 14, role: 'admin' }, comment), true);
  assert.equal(canManageComment({ id: 13, role: 'user' }, comment), false);
  assert.equal(canManageComment(null, comment), false);
});
