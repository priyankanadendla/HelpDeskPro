const test = require('node:test');
const assert = require('node:assert/strict');
const { RESPONSES, listCannedResponses } = require('../src/cannedResponses');

test('canned responses are read-only templates with category filtering', () => {
  assert.ok(RESPONSES.length >= 5);
  assert.equal(listCannedResponses('access').length, 1);
  assert.equal(listCannedResponses('unknown').length, 0);
  assert.ok(listCannedResponses().every((item) => item.id && item.title && item.body));
});
