'use strict';
const test=require('node:test'),a=require('node:assert/strict');const d=require('../src/auditDiff');
test('reports changed, added and removed fields',()=>a.deepEqual(d.diffObjects({a:1,b:2},{a:3,c:4}),[{field:'a',from:1,to:3},{field:'b',from:2,to:null},{field:'c',from:null,to:4}]));
test('omits credentials by default',()=>a.deepEqual(d.diffObjects({password:'old'},{password:'new'}),[]));
test('summarizes changed field names',()=>a.equal(d.summarizeChanges([{field:'status'},{field:'priority'}]),'status, priority'));