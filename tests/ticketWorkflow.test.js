const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransitionStatus } = require('../src/ticketWorkflow');

test('ticket workflow allows forward progress and valid reopen paths', () => {
  assert.equal(canTransitionStatus('Open', 'In Progress'), true);
  assert.equal(canTransitionStatus('In Progress', 'Resolved'), true);
  assert.equal(canTransitionStatus('Resolved', 'Closed'), true);
  assert.equal(canTransitionStatus('Closed', 'Open'), true);
  assert.equal(canTransitionStatus('Open', 'Closed'), false);
  assert.equal(canTransitionStatus('Closed', 'Resolved'), false);
  assert.equal(canTransitionStatus('Open', 'Open'), true);
});
