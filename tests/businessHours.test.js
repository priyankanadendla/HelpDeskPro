'use strict';
const test=require('node:test'),a=require('node:assert/strict');const h=require('../src/businessHours');
test('parses 24-hour time',()=>a.equal(h.minutes('09:30'),570));
test('counts weekday business minutes',()=>a.equal(h.businessMinutes(new Date(2026,0,5,8),new Date(2026,0,5,18),{open:'09:00',close:'17:00'}),480));
test('rejects invalid time',()=>a.throws(()=>h.minutes('9am'),TypeError));