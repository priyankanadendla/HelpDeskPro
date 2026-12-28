'use strict';
const test=require('node:test'),a=require('node:assert/strict');const m=require('../src/metricsAggregator');
test('groups missing values under unknown',()=>a.deepEqual(m.groupCount([{state:'open'},{}],'state'),{open:1,unknown:1}));
test('averages finite numeric values only',()=>a.equal(m.average([2,4,'6',Infinity]),3));
test('calculates percentages safely',()=>{a.equal(m.percentage(1,4),25);a.equal(m.percentage(0,0),0);});