'use strict';

const SORTS = Object.freeze({
  newest: 'created_at DESC, id DESC',
  oldest: 'created_at ASC, id ASC',
  updated: 'updated_at DESC, id DESC',
  priority: "CASE priority WHEN 'Urgent' THEN 4 WHEN 'High' THEN 3 WHEN 'Medium' THEN 2 ELSE 1 END DESC, created_at DESC",
  due: 'target_at ASC, id ASC',
  title: 'title COLLATE NOCASE ASC, id ASC'
});

function textFilter(value, field, maximum = 100) {
  if (value === undefined || value === null || value === '') return { valid: true, value: '' };
  if (typeof value !== 'string') return { valid: false, error: field + ' must be text.' };
  const normalized = value.trim();
  if (normalized.length > maximum) return { valid: false, error: field + ' is too long.' };
  return { valid: true, value: normalized };
}

function listFilter(value, allowed, field) {
  if (value === undefined || value === null || value === '') return { valid: true, value: '' };
  if (!allowed.includes(value)) return { valid: false, error: 'Unsupported ' + field + ' filter.' };
  return { valid: true, value };
}

function parsePage(value, fallback, maximum) {
  if (value === undefined || value === null || value === '') return { valid: true, value: fallback };
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) return { valid: false, error: 'Pagination value is out of range.' };
  return { valid: true, value: parsed };
}

function parseCatalogQuery(query = {}) {
  const search = textFilter(query.q, 'Search', 100);
  const category = textFilter(query.category, 'Category', 40);
  const audience = listFilter(query.audience, ['All', 'Employees', 'Managers', 'Support'], 'audience');
  const page = parsePage(query.page, 1, 100000);
  const limit = parsePage(query.limit, 20, 100);
  const sort = listFilter(query.sort, Object.keys(SORTS), 'sort');
  const active = query.active === undefined ? '' : query.active;
  const errors = [search, category, audience, page, limit, sort].filter((item) => !item.valid).map((item) => item.error);
  if (active !== '' && !['true', 'false', true, false, '1', '0', 1, 0].includes(active)) errors.push('Active filter must be true or false.');
  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    filters: {
      search: search.value,
      category: category.value,
      audience: audience.value,
      active: active === '' ? null : [true, 'true', '1', 1].includes(active)
    },
    pagination: { page: page.value, limit: limit.value, offset: (page.value - 1) * limit.value },
    orderBy: SORTS[sort.value || 'newest']
  };
}

function parseRequestQuery(query = {}) {
  const search = textFilter(query.q, 'Search', 100);
  const status = textFilter(query.status, 'Status', 40);
  const category = textFilter(query.category, 'Category', 40);
  const priority = listFilter(query.priority, ['Low', 'Medium', 'High', 'Urgent'], 'priority');
  const sort = listFilter(query.sort, Object.keys(SORTS), 'sort');
  const page = parsePage(query.page, 1, 100000);
  const limit = parsePage(query.limit, 20, 100);
  const errors = [search, status, category, priority, sort, page, limit].filter((item) => !item.valid).map((item) => item.error);
  if (errors.length) return { valid: false, errors };
  return {
    valid: true,
    filters: { search: search.value, status: status.value, category: category.value, priority: priority.value },
    pagination: { page: page.value, limit: limit.value, offset: (page.value - 1) * limit.value },
    orderBy: SORTS[sort.value || 'newest']
  };
}

function escapeLike(value) {
  return String(value).replace(/[\\\\%_]/g, (character) => '\\\\' + character);
}

function buildCatalogWhere(filters = {}, alias = 'c') {
  const clauses = [];
  const params = [];
  if (filters.search) {
    const term = '%' + escapeLike(filters.search) + '%';
    clauses.push('(' + alias + '.title LIKE ? ESCAPE \'\\\\\' OR ' + alias + '.description LIKE ? ESCAPE \'\\\\\')');
    params.push(term, term);
  }
  if (filters.category) {
    clauses.push(alias + '.category = ?');
    params.push(filters.category);
  }
  if (filters.audience) {
    clauses.push(alias + '.audience = ?');
    params.push(filters.audience);
  }
  if (filters.active !== null && filters.active !== undefined) {
    clauses.push(alias + '.active = ?');
    params.push(filters.active ? 1 : 0);
  }
  return { sql: clauses.length ? 'WHERE ' + clauses.join(' AND ') : '', params };
}

function buildRequestWhere(filters = {}, alias = 'r') {
  const clauses = [];
  const params = [];
  if (filters.search) {
    const term = '%' + escapeLike(filters.search) + '%';
    clauses.push('(' + alias + '.title LIKE ? ESCAPE \'\\\\\' OR ' + alias + '.description LIKE ? ESCAPE \'\\\\\')');
    params.push(term, term);
  }
  for (const [key, column] of [['status', 'status'], ['category', 'category'], ['priority', 'priority']]) {
    if (filters[key]) {
      clauses.push(alias + '.' + column + ' = ?');
      params.push(filters[key]);
    }
  }
  return { sql: clauses.length ? 'WHERE ' + clauses.join(' AND ') : '', params };
}

function pagination(total, page, limit) {
  const count = Math.max(0, Number(total) || 0);
  const pages = Math.max(1, Math.ceil(count / limit));
  return {
    page,
    limit,
    total: count,
    pages,
    hasPrevious: page > 1,
    hasNext: page < pages,
    from: count ? (page - 1) * limit + 1 : 0,
    to: Math.min(count, page * limit)
  };
}

module.exports = {
  SORTS, textFilter, listFilter, parsePage, parseCatalogQuery,
  parseRequestQuery, escapeLike, buildCatalogWhere, buildRequestWhere,
  pagination
};
