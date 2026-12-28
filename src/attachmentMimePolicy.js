const DEFAULT_MIME_TYPES = Object.freeze(['image/jpeg', 'image/png', 'application/pdf', 'text/plain', 'application/zip']);
function validateAttachmentMime(file, allowedTypes = DEFAULT_MIME_TYPES) {
  if (!file || typeof file !== 'object') return { valid: false, reason: 'invalid_file' };
  const mime = typeof file.mimetype === 'string' ? file.mimetype.split(';')[0].trim().toLowerCase() : '';
  if (!mime || !Array.isArray(allowedTypes) || !allowedTypes.includes(mime)) return { valid: false, reason: 'unsupported_mime_type', mime };
  const size = Number(file.size);
  if (!Number.isFinite(size) || size < 0) return { valid: false, reason: 'invalid_size', mime };
  return { valid: true, mime, size };
}
module.exports = { DEFAULT_MIME_TYPES, validateAttachmentMime };