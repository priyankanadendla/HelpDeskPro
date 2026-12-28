function encodeCursor(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError('Cursor value must be an object.');
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}
function decodeCursor(token, allowedKeys = ['id', 'createdAt']) {
  if (typeof token !== 'string' || token.length < 4 || token.length > 2048 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return { valid: false, error: 'Cursor token is malformed.' };
  }
  try {
    const value = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('shape');
    const keys = Object.keys(value);
    if (!keys.length || keys.some((key) => !allowedKeys.includes(key))) throw new Error('keys');
    if (Object.values(value).some((item) => !['string', 'number'].includes(typeof item) || (typeof item === 'number' && !Number.isFinite(item)))) throw new Error('values');
    return { valid: true, value };
  } catch {
    return { valid: false, error: 'Cursor payload is invalid.' };
  }
}
module.exports = { encodeCursor, decodeCursor };