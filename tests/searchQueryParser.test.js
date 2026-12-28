'use strict';
const test=require('node:test'),a=require('node:assert/strict');const {parseSearchQuery:p}=require('../src/searchQueryParser');
test('separates text and supported filters',()=>a.deepEqual(p('login status:open "cannot sign in"'),{terms:['login','cannot sign in'],filters:{status:'open'}}));
test('keeps unknown filters as plain text',()=>a.deepEqual(p('owner:me'),{terms:['owner:me'],filters:{}}));
test('enforces query length',()=>a.throws(()=>p('x'.repeat(201)),RangeError));