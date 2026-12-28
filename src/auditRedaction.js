const SENSITIVE_KEYS = new Set(['password', 'token', 'access_token', 'refresh_token', 'authorization', 'cookie', 'secret', 'api_key']);
function redactValue(value, options = {}) {
  const replacement = options.replacement || '[REDACTED]';
  const maxDepth = Number.isInteger(options.maxDepth) ? options.maxDepth : 8;
  function visit(input, depth) {
    if (depth > maxDepth) return '[TRUNCATED]';
    if (Array.isArray(input)) return input.map((item) => visit(item, depth + 1));
    if (!input || typeof input !== 'object') return input;
    const output = {};
    for (const [key, item] of Object.entries(input)) {
      const normalized = key.toLowerCase().replace(/[\s-]/g, '_');
      output[key] = SENSITIVE_KEYS.has(normalized) ? replacement : visit(item, depth + 1);
    }
    return output;
  }
  return visit(value, 0);
}
function redactAuditEvent(event) {
  if (!event || typeof event !== 'object') throw new TypeError('Audit event is required.');
  return { ...redactValue(event), redacted: true };
}
module.exports = { SENSITIVE_KEYS, redactValue, redactAuditEvent };