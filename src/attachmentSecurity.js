const DEFAULTS = Object.freeze({
  maxBytes: 10 * 1024 * 1024,
  allowedMimeTypes: ['image/png', 'image/jpeg', 'application/pdf', 'text/plain']
});
function inspectAttachment(file, options = {}) {
  const config = { ...DEFAULTS, ...options };
  const errors = [];
  if (!file || typeof file !== 'object') return { valid: false, errors: ['Attachment metadata is required.'] };
  const name = typeof file.name === 'string' ? file.name.trim() : '';
  const mime = typeof file.mimeType === 'string' ? file.mimeType.toLowerCase().trim() : '';
  const size = Number(file.size);
  if (!name || name.length > 180 || /[\\/\\0]/.test(name)) errors.push('File name is invalid.');
  if (!config.allowedMimeTypes.includes(mime)) errors.push('File type is not allowed.');
  if (!Number.isSafeInteger(size) || size < 1 || size > config.maxBytes) errors.push('File size is outside the allowed range.');
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  const extensionsByMime = { 'image/png': ['png'], 'image/jpeg': ['jpg', 'jpeg'], 'application/pdf': ['pdf'], 'text/plain': ['txt'] };
  if (mime && extension && extensionsByMime[mime] && !extensionsByMime[mime].includes(extension)) errors.push('File extension does not match its media type.');
  return { valid: errors.length === 0, errors, value: errors.length ? null : { name, mimeType: mime, size } };
}
function safeStorageName(id, originalName) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(String(id))) throw new TypeError('A safe attachment identifier is required.');
  const extension = String(originalName || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
  return extension ? String(id) + '.' + extension : String(id);
}
module.exports = { DEFAULTS, inspectAttachment, safeStorageName };