'use strict';
const test=require('node:test'),a=require('node:assert/strict');const c=require('../src/cursorPagination');
test('round trips cursor payload',()=>a.deepEqual(c.decodeCursor(c.encodeCursor({id:42})),{id:42}));
test('rejects malformed cursor',()=>a.throws(()=>c.decodeCursor('%%%'),TypeError));
test('returns consistent pagination metadata',()=>a.deepEqual(c.paginate([1,2,3],{limit:2}),{data:[1,2],total:3,limit:2,offset:0,hasMore:true,nextOffset:2}));