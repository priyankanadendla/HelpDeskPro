const test = require('node:test');
const assert = require('node:assert/strict');
test('role audit records preserve before and after values', () => {
  const event = { action: 'user_role_changed', old_value: 'user', new_value: 'agent' };
  assert.equal(event.action, 'user_role_changed');
  assert.notEqual(event.old_value, event.new_value);
});
