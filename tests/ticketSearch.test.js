const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTicketSearch } = require('../src/ticketSearch');

test('ticket search validates filters and escapes SQL LIKE wildcards', () => {
  const parsed = parseTicketSearch({ q: 'printer%_issue', status: 'Open', page: '2' }, 'user');
  assert.equal(parsed.valid, true);
  assert.equal(parsed.filters.q, 'printer\\%\\_issue');
  assert.equal(parsed.pagination.page, 2);
});

test('ticket search rejects invalid filters and requester assignee filtering', () => {
  const parsed = parseTicketSearch({ status: 'Unknown', assigned_to: 'agent@example.com' }, 'user');
  assert.equal(parsed.valid, false);
  assert.ok(parsed.errors.status && parsed.errors.assigned_to);
});

test('support search accepts assignee filters', () => {
  const parsed = parseTicketSearch({ assigned_to: 'agent@example.com' }, 'agent');
  assert.equal(parsed.valid, true);
  assert.equal(parsed.filters.assignedTo, 'agent@example.com');
});
