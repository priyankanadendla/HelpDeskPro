'use strict';

const CATEGORIES = Object.freeze(['Access', 'Accounts', 'Hardware', 'Software', 'Network', 'Security', 'Facilities', 'Data', 'Other']);
const REQUEST_STATES = Object.freeze(['Draft', 'Submitted', 'Awaiting Approval', 'Approved', 'Rejected', 'In Progress', 'Waiting for Requester', 'Fulfilled', 'Cancelled']);
const PRIORITIES = Object.freeze(['Low', 'Medium', 'High', 'Urgent']);
const APPROVAL_DECISIONS = Object.freeze(['Pending', 'Approved', 'Rejected', 'Skipped']);
const MAX_TITLE = 120;
const MAX_DESCRIPTION = 5000;
const MAX_ITEMS = 100;
const MAX_TAGS = 12;

const transitions = Object.freeze({
  Draft: ['Submitted', 'Cancelled'],
  Submitted: ['Awaiting Approval', 'Approved', 'Rejected', 'Cancelled'],
  'Awaiting Approval': ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['In Progress', 'Cancelled'],
  Rejected: [],
  'In Progress': ['Waiting for Requester', 'Fulfilled', 'Cancelled'],
  'Waiting for Requester': ['In Progress', 'Cancelled'],
  Fulfilled: [],
  Cancelled: []
});

function cleanText(value, limit, field) {
  if (typeof value !== 'string') return { valid: false, error: field + ' must be text.' };
  const normalized = value.normalize('NFKC').replace(/\\r\\n?/g, '\\n').trim();
  if (!normalized) return { valid: false, error: field + ' is required.' };
  if (normalized.length > limit) return { valid: false, error: field + ' must be ' + limit + ' characters or fewer.' };
  if (/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]/.test(normalized)) return { valid: false, error: field + ' contains unsupported control characters.' };
  return { valid: true, value: normalized };
}

function cleanOptionalText(value, limit, field) {
  if (value === undefined || value === null || value === '') return { valid: true, value: '' };
  if (typeof value !== 'string') return { valid: false, error: field + ' must be text.' };
  const normalized = value.normalize('NFKC').trim();
  if (normalized.length > limit) return { valid: false, error: field + ' must be ' + limit + ' characters or fewer.' };
  if (/[\\u0000-\\u001F]/.test(normalized)) return { valid: false, error: field + ' contains unsupported control characters.' };
  return { valid: true, value: normalized };
}

function enumValue(value, allowed, fallback, field) {
  const candidate = value === undefined || value === null || value === '' ? fallback : value;
  if (!allowed.includes(candidate)) return { valid: false, error: field + ' must be one of: ' + allowed.join(', ') + '.' };
  return { valid: true, value: candidate };
}

function positiveInteger(value, field, maximum = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) return { valid: false, error: field + ' must be a positive integer.' };
  return { valid: true, value: parsed };
}

function nonNegativeNumber(value, field, maximum = 100000000) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > maximum) return { valid: false, error: field + ' must be a non-negative number.' };
  return { valid: true, value: Math.round(parsed * 100) / 100 };
}

function normalizeTags(value) {
  if (value === undefined || value === null) return { valid: true, value: [] };
  if (!Array.isArray(value)) return { valid: false, error: 'Tags must be an array.' };
  if (value.length > MAX_TAGS) return { valid: false, error: 'A request can have at most ' + MAX_TAGS + ' tags.' };
  const tags = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== 'string') return { valid: false, error: 'Every tag must be text.' };
    const tag = item.normalize('NFKC').trim().replace(/\\s+/g, ' ');
    if (!tag || tag.length > 30) return { valid: false, error: 'Tags must contain 1 to 30 characters.' };
    const key = tag.toLocaleLowerCase('en');
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  }
  return { valid: true, value: tags };
}

function normalizeAnswers(value) {
  if (value === undefined || value === null) return { valid: true, value: {} };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { valid: false, error: 'Answers must be an object.' };
  const entries = Object.entries(value);
  if (entries.length > 40) return { valid: false, error: 'A request can contain at most 40 answers.' };
  const result = {};
  for (const [key, answer] of entries) {
    const normalizedKey = key.trim();
    if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(normalizedKey)) return { valid: false, error: 'Answer field names may contain letters, numbers, dots, underscores and hyphens.' };
    if (typeof answer === 'string') {
      if (answer.length > 2000) return { valid: false, error: 'Text answers must be 2000 characters or fewer.' };
      result[normalizedKey] = answer.trim();
    } else if (typeof answer === 'number' && Number.isFinite(answer)) {
      result[normalizedKey] = answer;
    } else if (typeof answer === 'boolean' || answer === null) {
      result[normalizedKey] = answer;
    } else if (Array.isArray(answer) && answer.length <= 30 && answer.every((entry) => typeof entry === 'string' && entry.length <= 100)) {
      result[normalizedKey] = [...answer];
    } else {
      return { valid: false, error: 'Unsupported answer value for ' + normalizedKey + '.' };
    }
  }
  return { valid: true, value: result };
}

function validateCatalogItem(input, options = {}) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: ['Catalog item must be an object.'] };
  const title = cleanText(input.title, MAX_TITLE, 'Title');
  const description = cleanText(input.description, MAX_DESCRIPTION, 'Description');
  const category = enumValue(input.category, CATEGORIES, 'Other', 'Category');
  const priority = enumValue(input.defaultPriority, PRIORITIES, 'Medium', 'Default priority');
  const cost = nonNegativeNumber(input.estimatedCost ?? 0, 'Estimated cost');
  const duration = positiveInteger(input.targetHours ?? 24, 'Target hours', 24 * 365);
  const tags = normalizeTags(input.tags);
  for (const result of [title, description, category, priority, cost, duration, tags]) if (!result.valid) errors.push(result.error);
  const audience = input.audience === undefined ? 'All' : input.audience;
  if (!['All', 'Employees', 'Managers', 'Support'].includes(audience)) errors.push('Audience must be All, Employees, Managers or Support.');
  const requiresApproval = input.requiresApproval === undefined ? false : input.requiresApproval;
  if (typeof requiresApproval !== 'boolean') errors.push('Requires approval must be a boolean.');
  const active = input.active === undefined ? true : input.active;
  if (typeof active !== 'boolean') errors.push('Active must be a boolean.');
  if (options.partial && errors.length === 0) return { valid: true, value: { title: title.value, description: description.value, category: category.value, defaultPriority: priority.value, estimatedCost: cost.value, targetHours: duration.value, tags: tags.value, audience, requiresApproval, active } };
  if (errors.length) return { valid: false, errors };
  return { valid: true, value: { title: title.value, description: description.value, category: category.value, defaultPriority: priority.value, estimatedCost: cost.value, targetHours: duration.value, tags: tags.value, audience, requiresApproval, active } };
}

function validateRequest(input) {
  const errors = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: ['Request must be an object.'] };
  const itemId = positiveInteger(input.catalogItemId, 'Catalog item ID');
  const title = cleanOptionalText(input.title, MAX_TITLE, 'Title');
  const description = cleanOptionalText(input.description, MAX_DESCRIPTION, 'Description');
  const answers = normalizeAnswers(input.answers);
  const tags = normalizeTags(input.tags);
  const priority = enumValue(input.priority, PRIORITIES, undefined, 'Priority');
  for (const result of [itemId, title, description, answers, tags, priority]) if (!result.valid) errors.push(result.error);
  if (errors.length) return { valid: false, errors };
  return { valid: true, value: { catalogItemId: itemId.value, title: title.value, description: description.value, answers: answers.value, tags: tags.value, priority: priority.value } };
}

function validateApproval(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: ['Approval decision must be an object.'] };
  const decision = enumValue(input.decision, ['Approved', 'Rejected'], undefined, 'Decision');
  const note = cleanOptionalText(input.note, 1000, 'Approval note');
  const errors = [decision, note].filter((result) => !result.valid).map((result) => result.error);
  if (errors.length) return { valid: false, errors };
  if (decision.value === 'Rejected' && !note.value) return { valid: false, errors: ['A rejection note is required.'] };
  return { valid: true, value: { decision: decision.value, note: note.value } };
}

function validateFulfillment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { valid: false, errors: ['Fulfillment data must be an object.'] };
  const note = cleanText(input.note, 2000, 'Fulfillment note');
  const reference = cleanOptionalText(input.reference, 120, 'Fulfillment reference');
  const errors = [note, reference].filter((result) => !result.valid).map((result) => result.error);
  if (errors.length) return { valid: false, errors };
  return { valid: true, value: { note: note.value, reference: reference.value } };
}

function validateTransition(current, next) {
  if (!REQUEST_STATES.includes(current) || !REQUEST_STATES.includes(next)) return { valid: false, reason: 'unknown_state' };
  if (current === next) return { valid: true, unchanged: true };
  return transitions[current].includes(next) ? { valid: true, unchanged: false } : { valid: false, reason: 'invalid_transition' };
}

function transitionRequest(request, nextState, metadata = {}) {
  if (!request || typeof request !== 'object') throw new TypeError('Request record is required.');
  const check = validateTransition(request.status, nextState);
  if (!check.valid) return { valid: false, reason: check.reason, request };
  if (check.unchanged) return { valid: true, unchanged: true, request };
  const timestamp = metadata.now || new Date().toISOString();
  return {
    valid: true,
    unchanged: false,
    request: { ...request, status: nextState, updatedAt: timestamp, ...(metadata.actorId ? { updatedBy: metadata.actorId } : {}) }
  };
}

function normalizeApprovalSteps(steps) {
  if (!Array.isArray(steps) || steps.length > 10) return { valid: false, errors: ['Approval steps must be an array containing at most 10 steps.'] };
  const errors = [];
  const normalized = [];
  const seen = new Set();
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index];
    if (!step || typeof step !== 'object' || Array.isArray(step)) {
      errors.push('Approval step ' + (index + 1) + ' must be an object.');
      continue;
    }
    const role = step.role;
    if (!['manager', 'admin', 'agent', 'requester_manager'].includes(role)) errors.push('Approval step ' + (index + 1) + ' has an unsupported role.');
    const label = cleanText(step.label || role, 60, 'Approval step label');
    if (!label.valid) errors.push(label.error);
    const key = role + ':' + String(step.approverId || '');
    if (seen.has(key)) errors.push('Duplicate approval step: ' + key + '.');
    seen.add(key);
    normalized.push({ sequence: index + 1, role, label: label.valid ? label.value : role, approverId: step.approverId || null, required: step.required !== false });
  }
  return errors.length ? { valid: false, errors } : { valid: true, value: normalized };
}

function buildRequestTitle(item, override) {
  const candidate = typeof override === 'string' ? override.trim() : '';
  return candidate || item.title;
}

function isTerminalState(status) {
  return ['Rejected', 'Fulfilled', 'Cancelled'].includes(status);
}

function canRequesterCancel(request) {
  return request && ['Draft', 'Submitted', 'Awaiting Approval', 'Approved', 'Waiting for Requester'].includes(request.status);
}

function canAgentFulfill(request) {
  return request && ['Approved', 'In Progress'].includes(request.status);
}

function summarizeRequest(request) {
  return {
    id: request.id,
    title: request.title,
    category: request.category,
    status: request.status,
    priority: request.priority,
    requesterId: request.requesterId,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    targetAt: request.targetAt,
    isTerminal: isTerminalState(request.status)
  };
}

module.exports = {
  CATEGORIES, REQUEST_STATES, PRIORITIES, APPROVAL_DECISIONS, transitions,
  cleanText, cleanOptionalText, enumValue, positiveInteger, nonNegativeNumber,
  normalizeTags, normalizeAnswers, validateCatalogItem, validateRequest,
  validateApproval, validateFulfillment, validateTransition, transitionRequest,
  normalizeApprovalSteps, buildRequestTitle, isTerminalState, canRequesterCancel,
  canAgentFulfill, summarizeRequest
};
