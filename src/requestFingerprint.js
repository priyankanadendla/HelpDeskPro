const { createHash } = require('node:crypto');
function stableSerialize(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableSerialize).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((key) => JSON.stringify(key) + ':' + stableSerialize(value[key])).join(',') + '}';
}
function createRequestFingerprint(input, options = {}) {
  const method = String(options.method || 'POST').toUpperCase();
  const route = String(options.route || '/').replace(/\/+$/, '') || '/';
  const identity = String(options.identity || 'anonymous');
  const payload = stableSerialize(input === undefined ? null : input);
  return createHash('sha256').update([method, route, identity, payload].join('\n')).digest('hex');
}
module.exports = { stableSerialize, createRequestFingerprint };