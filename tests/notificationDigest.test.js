'use strict';
const test=require('node:test'),a=require('node:assert/strict');const {buildNotificationDigest:b}=require('../src/notificationDigest');
test('groups and counts notifications by category',()=>{const x=b([{category:'ticket',created_at:'2026-01-01'},{category:'ticket',created_at:'2026-01-02'},{category:'system'}]);a.equal(x.length,2);a.equal(x.find(g=>g.category==='ticket').count,2);});
test('limits visible items but preserves total count',()=>{const x=b([{category:'x'},{category:'x'}],{limit:1})[0];a.equal(x.count,2);a.equal(x.items.length,1);});
test('rejects non-array input',()=>a.throws(()=>b({}),TypeError));