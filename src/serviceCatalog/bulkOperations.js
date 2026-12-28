'use strict';

const MAX_BULK_REQUESTS = 50;

function normalizeIds(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_BULK_REQUESTS) {
    return { valid: false, error: 'Select between 1 and ' + MAX_BULK_REQUESTS + ' requests.' };
  }
  const ids = [];
  const seen = new Set();
  for (const valueId of value) {
    const id = Number(valueId);
    if (!Number.isSafeInteger(id) || id < 1) return { valid: false, error: 'Every request ID must be a positive integer.' };
    if (seen.has(id)) return { valid: false, error: 'Duplicate request IDs are not allowed.' };
    seen.add(id);
    ids.push(id);
  }
  return { valid: true, value: ids };
}

function normalizeAssignee(value) {
  if (value === null || value === undefined || value === '') return { valid: true, value: null };
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) return { valid: false, error: 'Assignee ID must be a positive integer or null.' };
  return { valid: true, value: id };
}

function normalizeBulkNote(value) {
  if (value === undefined || value === null) return { valid: true, value: '' };
  if (typeof value !== 'string') return { valid: false, error: 'Bulk assignment note must be text.' };
  const note = value.trim();
  if (note.length > 500) return { valid: false, error: 'Bulk assignment note must be 500 characters or fewer.' };
  return { valid: true, value: note };
}

function validateBulkAssignment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['Bulk assignment data must be an object.'] };
  }
  const ids = normalizeIds(input.requestIds);
  const assignee = normalizeAssignee(input.assigneeId);
  const note = normalizeBulkNote(input.note);
  const errors = [ids, assignee, note].filter((item) => !item.valid).map((item) => item.error);
  if (errors.length) return { valid: false, errors };
  return { valid: true, value: { requestIds: ids.value, assigneeId: assignee.value, note: note.value } };
}

function planBulkAssignment(requests, assigneeId, options = {}) {
  const list = Array.isArray(requests) ? requests : [];
  const ids = new Set(list.map((request) => Number(request.id)));
  if (ids.size !== list.length) return { valid: false, reason: 'duplicate_request_records' };
  if (list.some((request) => !request || !Number.isSafeInteger(Number(request.id)))) {
    return { valid: false, reason: 'invalid_request_record' };
  }
  const terminal = list.filter((request) => ['Fulfilled', 'Rejected', 'Cancelled'].includes(request.status));
  if (terminal.length && options.allowTerminal !== true) {
    return { valid: false, reason: 'terminal_requests_included', requestIds: terminal.map((request) => request.id) };
  }
  return {
    valid: true,
    changes: list.filter((request) => Number(request.assignedTo || 0) !== Number(assigneeId || 0)).map((request) => ({
      requestId: request.id,
      previousAssigneeId: request.assignedTo || null,
      assigneeId: assigneeId || null,
      status: request.status
    }))
  };
}

function summarizeBulkAssignment(plan) {
  if (!plan || !plan.valid) return { changed: 0, skipped: 0, valid: false };
  return {
    valid: true,
    changed: plan.changes.length,
    skipped: Math.max(0, Number(plan.total || 0) - plan.changes.length),
    requestIds: plan.changes.map((change) => change.requestId)
  };
}

module.exports = {
  MAX_BULK_REQUESTS, normalizeIds, normalizeAssignee, normalizeBulkNote,
  validateBulkAssignment, planBulkAssignment, summarizeBulkAssignment
};
