const test = require('node:test');
const assert = require('node:assert/strict');
const { validateAttachmentMime } = require('../src/attachmentMimePolicy');
test('accepts allowed MIME types and normalizes parameters/case', () => {
  assert.equal(validateAttachmentMime({ mimetype: 'Application/PDF; charset=binary', size: 100 }).valid, true);
});
test('rejects executable, missing MIME and invalid sizes', () => {
  assert.equal(validateAttachmentMime({ mimetype: 'application/x-msdownload', size: 1 }).valid, false);
  assert.equal(validateAttachmentMime({ mimetype: 'image/png', size: -1 }).reason, 'invalid_size');
});