'use strict';
const test=require('node:test'),a=require('node:assert/strict');const e=require('../src/emailAddress');
test('normalizes addresses',()=>a.equal(e.normalizeEmail(' USER@Example.COM '),'user@example.com'));
test('accepts valid addresses',()=>a.equal(e.isValidEmail('help@example.com'),true));
test('rejects malformed addresses',()=>{for(const x of ['a@b','a..b@example.com','a @example.com','@example.com'])a.equal(e.isValidEmail(x),false);});