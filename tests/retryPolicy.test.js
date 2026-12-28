'use strict';
const test=require('node:test'),a=require('node:assert/strict');const r=require('../src/retryPolicy');
test('uses capped exponential backoff',()=>{a.equal(r.calculateDelay(0),250);a.equal(r.calculateDelay(3),2000);a.equal(r.calculateDelay(20),10000);});
test('retries transient errors within attempt limit',()=>{a.equal(r.shouldRetry({status:503},1),true);a.equal(r.shouldRetry({status:400},1),false);a.equal(r.shouldRetry({status:503},3),false);});