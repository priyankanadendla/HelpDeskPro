const { CATEGORIES, PRIORITIES, STATUSES } = require('./ticketValidation');
const { parsePagination } = require('./pagination');

function parseTicketSearch(query = {}, role = 'user') {
  const errors = {};
  const support = ['admin', 'agent'].includes(role);
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  if (q.length > 100) errors.q = 'Search text must be 100 characters or fewer.';
  if (query.status && !STATUSES.includes(query.status)) errors.status = 'Unsupported status filter.';
  if (query.priority && !PRIORITIES.includes(query.priority)) errors.priority = 'Unsupported priority filter.';
  if (query.category && !CATEGORIES.includes(query.category)) errors.category = 'Unsupported category filter.';
  if (query.assigned_to && !support) errors.assigned_to = 'Only support team members can filter by assignee.';
  const pagination = parsePagination(query);
  const escaped = q.replace(/[\\%_]/g, (character) => `\\${character}`);
  return {
    valid: Object.keys(errors).length === 0,
    errors,
    filters: { q: escaped, status: query.status || '', priority: query.priority || '', category: query.category || '', assignedTo: support ? (query.assigned_to || '') : '' },
    pagination
  };
}
module.exports = { parseTicketSearch };
