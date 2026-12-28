const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBulkTicketUpdate } = require('../src/bulkTicketValidation');

test('bulk ticket validation accepts bounded unique ids and a valid update', () => {
  const result = validateBulkTicketUpdate({ ids: [1, 2, 2], update: { priority: 'High' } });
  assert.equal(result.valid, true);
  assert.deepEqual(result.value.ids, [1, 2]);
});

test('bulk ticket validation rejects empty, oversized, and invalid updates', () => {
  assert.equal(validateBulkTicketUpdate({ ids: [], update: { status: 'Closed' } }).valid, false);
  assert.equal(validateBulkTicketUpdate({ ids: Array.from({ length: 51 }, (_, i) => i + 1), update: { status: 'Open' } }).valid, false);
  assert.equal(validateBulkTicketUpdate({ ids: [1], update: { isAdmin: true } }).valid, false);
});
