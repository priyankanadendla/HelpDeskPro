'use strict';
const test=require('node:test'),a=require('node:assert/strict');const r=require('../src/dateRange');
test('normalizes inclusive day boundaries',()=>{const x=r.createRange('2026-01-02','2026-01-02');a.equal(x.start.getHours(),0);a.equal(x.end.getHours(),23);a.equal(r.contains(x,'2026-01-02T12:00:00'),true);});
test('rejects invalid and reversed dates',()=>{a.throws(()=>r.startOfDay('bad'),TypeError);a.throws(()=>r.createRange('2026-02-02','2026-02-01'),RangeError);});