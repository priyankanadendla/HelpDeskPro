'use strict';

const ALLOWED = new Set(['status', 'priority', 'assignee', 'tag']);

function parseSearchQuery(value, options = {}) {
  if (typeof value !== 'string') throw new TypeError('Query must be a string.');
  const max = options.maxLength ?? 200;
  if (!Number.isInteger(max) || max < 1) throw new RangeError('maxLength must be positive.');
  const query = value.trim();
  if (query.length > max) throw new RangeError('Query is too long.');

  const terms = [];
  const filters = {};
  const tokens = query.match(/"[^"]*"|\S+/g) || [];
  for (const token of tokens) {
    const normalized = token.replace(/^"|"$/g, '');
    const separator = normalized.indexOf(':');
    const key = separator > 0 ? normalized.slice(0, separator).toLowerCase() : '';
    const filterValue = separator > 0 ? normalized.slice(separator + 1) : '';
    if (ALLOWED.has(key) && filterValue) filters[key] = filterValue;
    else if (normalized) terms.push(normalized);
  }
  return { terms, filters };
}

module.exports = { ALLOWED, parseSearchQuery };
