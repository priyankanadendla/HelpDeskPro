'use strict';
const test=require('node:test'),a=require('node:assert/strict');const c=require('../src/csvImport');
test('parses quoted commas and escaped quotes',()=>a.deepEqual(c.parseCsvLine('"A, B","say ""hello"""'),['A, B','say "hello"']));
test('maps values to header names',()=>a.deepEqual(c.parseCsv('subject,status\\n"Login, issue",open'),[{subject:'Login, issue',status:'open'}]));
test('rejects malformed rows and duplicate headers',()=>{a.throws(()=>c.parseCsv('a,b\\n1'),SyntaxError);a.throws(()=>c.parseCsv('a,a\\n1,2'),SyntaxError);});