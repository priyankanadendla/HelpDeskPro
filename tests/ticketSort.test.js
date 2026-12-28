'use strict';
const test=require('node:test'),a=require('node:assert/strict');const s=require('../src/ticketSort');
test('falls back from unsupported sort fields',()=>a.deepEqual(s.normalizeSort({field:'unsafe'}),{field:'created_at',direction:'desc'}));
test('sorts a copy in requested order',()=>{const rows=[{priority:3},{priority:1},{priority:2}];a.deepEqual(s.sortTickets(rows,{field:'priority',direction:'asc'}).map(x=>x.priority),[1,2,3]);a.equal(rows[0].priority,3);});