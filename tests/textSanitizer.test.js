'use strict';
const test=require('node:test'),a=require('node:assert/strict');const s=require('../src/textSanitizer');
test('normalizes control characters and line endings',()=>a.equal(s.normalizePlainText(' hi\\r\\nthere\\u0000 '),'hi\\nthere'));
test('enforces maximum length',()=>a.equal(s.normalizePlainText('abcdef',{maxLength:3}),'abc'));
test('escapes HTML special characters',()=>a.equal(s.escapeHtml('<a x="y">'),'&lt;a x=&quot;y&quot;&gt;'));