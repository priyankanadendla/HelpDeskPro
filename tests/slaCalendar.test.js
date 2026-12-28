'use strict';
const test=require('node:test'),a=require('node:assert/strict');const c=require('../src/slaCalendar');
test('excludes weekends and holidays',()=>{a.equal(c.isWorkingDay(new Date(2026,0,3)),false);a.equal(c.isWorkingDay('2026-01-05T12:00:00Z',['2026-01-05']),false);});
test('moves weekend dates forward',()=>a.equal(c.nextWorkingDay(new Date(2026,0,3)).getDay(),1));
test('adds working days only',()=>a.equal(c.addWorkingDays(new Date(2026,0,2),1).getDay(),1));