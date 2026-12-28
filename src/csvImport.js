'use strict';

function parseCsvLine(line) {
  const cells = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') {
      value += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      cells.push(value);
      value = '';
    } else {
      value += char;
    }
  }
  if (quoted) throw new SyntaxError('Unclosed quoted field.');
  cells.push(value);
  return cells;
}

function parseCsv(input, options = {}) {
  if (typeof input !== 'string') throw new TypeError('CSV input must be a string.');
  const lines = input.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.length > 0);
  if (!lines.length) return [];
  const headers = parseCsvLine(lines.shift()).map(value => value.trim());
  if (headers.some(value => !value) || new Set(headers).size !== headers.length) {
    throw new SyntaxError('Headers must be non-empty and unique.');
  }
  const maxRows = options.maxRows ?? 5000;
  if (!Number.isInteger(maxRows) || maxRows < 0) throw new RangeError('maxRows must be non-negative.');
  if (lines.length > maxRows) throw new RangeError('Too many CSV rows.');
  return lines.map((line, index) => {
    const values = parseCsvLine(line);
    if (values.length !== headers.length) {
      throw new SyntaxError('Unexpected column count at row ' + (index + 2) + '.');
    }
    return Object.fromEntries(headers.map((header, i) => [header, values[i]]));
  });
}

module.exports = { parseCsvLine, parseCsv };
