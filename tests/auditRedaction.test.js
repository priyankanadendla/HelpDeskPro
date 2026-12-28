const test = require('node:test');
const assert = require('node:assert/strict');
const { redactValue, redactAuditEvent } = require('../src/auditRedaction');
test('redacts secrets recursively while retaining safe fields', () => {
  const result = redactValue({ user: 'agent', password: 'pw', nested: { access_token: 'abc', status: 'Open' } });
  assert.equal(result.password, '[REDACTED]');
  assert.equal(result.nested.access_token, '[REDACTED]');
  assert.equal(result.nested.status, 'Open');
});
test('handles arrays and marks audit events as redacted', () => {
  assert.deepEqual(redactValue([{ cookie: 'x' }]), [{ cookie: '[REDACTED]' }]);
  assert.equal(redactAuditEvent({ action: 'ticket.updated' }).redacted, true);
});