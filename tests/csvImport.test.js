'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const csv = require('../src/csvImport');

test('parses quoted commas and escaped quotes', () => {
  assert.deepEqual(csv.parseCsvLine('"A, B","say ""hello"""'), ['A, B', 'say "hello"']);
});

test('maps values to header names', () => {
  assert.deepEqual(csv.parseCsv('subject,status\n"Login, issue",open'), [
    { subject: 'Login, issue', status: 'open' }
  ]);
});

test('rejects malformed rows and duplicate headers', () => {
  assert.throws(() => csv.parseCsv('a,b\n1'), SyntaxError);
  assert.throws(() => csv.parseCsv('a,a\n1,2'), SyntaxError);
});
