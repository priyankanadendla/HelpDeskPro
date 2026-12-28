'use strict';

function normalizePlainText(value, options = {}) {
  if (typeof value !== 'string') throw new TypeError('Text must be a string.');
  const max = options.maxLength ?? 5000;
  if (!Number.isInteger(max) || max < 0) throw new RangeError('maxLength must be non-negative.');
  return value
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, max);
}

function escapeHtml(value) {
  if (typeof value !== 'string') throw new TypeError('Text must be a string.');
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

module.exports = { normalizePlainText, escapeHtml };
