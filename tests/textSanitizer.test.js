'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sanitizer = require('../src/textSanitizer');

test('normalizes control characters and line endings', () => {
  assert.equal(sanitizer.normalizePlainText(' hi\r\nthere\u0000 '), 'hi\nthere');
});

test('enforces maximum length', () => {
  assert.equal(sanitizer.normalizePlainText('abcdef', { maxLength: 3 }), 'abc');
});

test('escapes HTML special characters', () => {
  assert.equal(sanitizer.escapeHtml('<a x="y">'), '&lt;a x=&quot;y&quot;&gt;');
});
