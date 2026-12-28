'use strict';
const test=require('node:test'),a=require('node:assert/strict');const {IdempotencyStore}=require('../src/idempotency');
test('returns cached values until expiry',()=>{const s=new IdempotencyStore({ttlMs:100});s.set('req-1',{id:1},1000);a.deepEqual(s.get('req-1',1050),{id:1});a.equal(s.get('req-1',1100),undefined);});
test('evicts oldest entry at capacity',()=>{const s=new IdempotencyStore({maxEntries:1});s.set('a',1,1);s.set('b',2,2);a.equal(s.get('a',2),undefined);a.equal(s.get('b',2),2);});