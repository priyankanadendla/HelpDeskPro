const test = require('node:test');
const assert = require('node:assert/strict');
const { safeCsvCell, toCsv } = require('../src/csvSafety');
test('quotes CSV cells and neutralizes formula-leading values', () => {
  assert.equal(safeCsvCell('plain'), '"plain"');
  assert.equal(safeCsvCell('=SUM(1,2)'), '"\'=SUM(1,2)"');
  assert.equal(safeCsvCell('hello, world'), '"hello, world"');
});
test('serializes selected columns with CRLF rows', () => {
  assert.equal(toCsv([{ name: 'A', note: '+1' }], [{ key: 'name' }, { key: 'note' }]), '"name","note"\r\n"A","\'+1"');
  assert.throws(() => toCsv([], []));
});