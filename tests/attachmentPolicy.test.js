'use strict';
const test=require('node:test'),a=require('node:assert/strict');const {validateAttachment:v}=require('../src/attachmentPolicy');
test('accepts permitted PDF',()=>a.equal(v({size:100,mimetype:'application/pdf',originalname:'guide.pdf'}).valid,true));
test('rejects oversized or unsupported file',()=>a.equal(v({size:9999999,mimetype:'application/x-msdownload',originalname:'x.exe'}).valid,false));
test('rejects traversal names',()=>a.equal(v({size:10,mimetype:'text/plain',originalname:'../secret.txt'}).valid,false));