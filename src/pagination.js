function parsePagination(query = {}, defaults = {}) {
  const defaultLimit = defaults.limit || 10;
  const maxLimit = defaults.maxLimit || 50;
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit > 0
    ? Math.min(rawLimit, maxLimit)
    : defaultLimit;

  return Object.freeze({
    page,
    limit,
    offset: (page - 1) * limit
  });
}

function paginationMetadata(total, page, limit) {
  const pages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    pages,
    hasPreviousPage: page > 1,
    hasNextPage: page < pages
  };
}

module.exports = { parsePagination, paginationMetadata };
