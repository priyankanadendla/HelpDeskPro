function parseUserQuery(query = {}) {
  const search = typeof query.q === 'string' ? query.q.trim() : '';
  const errors = {};
  if (search.length > 80) errors.q = 'User search must be 80 characters or fewer.';
  return { valid: Object.keys(errors).length === 0, errors, search };
}
module.exports = { parseUserQuery };
