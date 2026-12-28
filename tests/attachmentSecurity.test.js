const test = require('node:test');
const assert = require('node:assert/strict');
const { inspectAttachment, safeStorageName } = require('../src/attachmentSecurity');
test('accepts allowed file metadata and rejects mismatched extension', () => {
  assert.equal(inspectAttachment({ name: 'guide.pdf', mimeType: 'application/pdf', size: 1024 }).valid, true);
  assert.equal(inspectAttachment({ name: 'guide.exe', mimeType: 'application/pdf', size: 1024 }).valid, false);
});
test('rejects path traversal and oversized attachments', () => {
  assert.equal(inspectAttachment({ name: '../x.txt', mimeType: 'text/plain', size: 5 }).valid, false);
  assert.equal(inspectAttachment({ name: 'x.txt', mimeType: 'text/plain', size: 99 }, { maxBytes: 10 }).valid, false);
});
test('creates storage names without trusting original paths', () => {
  assert.equal(safeStorageName('file_12', '../../report.PDF'), 'file_12.pdf');
  assert.throws(() => safeStorageName('../bad', 'x.txt'));
});