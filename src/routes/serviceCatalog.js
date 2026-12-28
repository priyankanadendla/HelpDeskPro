'use strict';

const router = require('express').Router();
const { auth } = require('../middleware');
router.use(auth);
const {
  db, mapCatalog, getCatalogItem, getRequest, listRequests, countRequests,
  listAllRequestsForAnalytics, insertEvent, listEvents, listComments,
  saveAnswers, insertApprovals
} = require('../serviceCatalog/repository');
const {
  validateCatalogItem, validateRequest, validateApproval, validateFulfillment,
  positiveInteger, buildRequestTitle
} = require('../serviceCatalog/domain');
const {
  isSupport, isAdmin, canViewCatalog, canSubmitRequest, canViewRequest,
  canManageCatalog, canApprove, canFulfill, canCancelRequest, canComment,
  canReadAnalytics, assertPermission
} = require('../serviceCatalog/policy');
const {
  approvalPlan, submitRequest, decideRequestApproval, beginFulfillment,
  completeFulfillment, cancelRequest, calculateApprovalProgress
} = require('../serviceCatalog/workflow');
const {
  parseCatalogQuery, parseRequestQuery, buildCatalogWhere, buildRequestWhere,
  pagination
} = require('../serviceCatalog/query');
const { summarize } = require('../serviceCatalog/analytics');
const { rankServiceAgents, recommendationSummary } = require('../serviceCatalog/assignment');
const { validateBulkAssignment, planBulkAssignment } = require('../serviceCatalog/bulkOperations');
const { getFormDefinition, validateCategoryAnswers } = require('../serviceCatalog/forms');
const { calculateServiceDueAt } = require('../serviceCatalog/sla');

function fail(res, status, error, details) {
  return res.status(status).json({ error, ...(details ? { details } : {}) });
}

function safeId(value) {
  return positiveInteger(value, 'ID');
}

function catalogPayload(row) {
  return mapCatalog(row);
}

function requestPayload(request) {
  if (!request) return null;
  return {
    ...request,
    approvalProgress: calculateApprovalProgress(request.approvals || [])
  };
}

router.get('/service-catalog', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to browse the service catalog.');
  const parsed = parseCatalogQuery(req.query);
  if (!parsed.valid) return fail(res, 400, 'Invalid catalog filters.', parsed.errors);
  const visibility = isSupport(req.user)
    ? { sql: parsed.filters.active === null ? '' : 'c.active = ?', params: parsed.filters.active === null ? [] : [parsed.filters.active ? 1 : 0] }
    : { sql: "c.active = 1 AND (c.audience = 'All' OR (c.audience = 'Employees' AND ? IN ('user','agent','admin')) OR (c.audience = 'Managers' AND ? IN ('manager','admin')) OR (c.audience = 'Support' AND ? IN ('agent','admin')))", params: [req.user.role, req.user.role, req.user.role] };
  const search = buildCatalogWhere(parsed.filters, 'c');
  const clauses = [visibility.sql, search.sql.replace(/^WHERE\s*/i, '')].filter(Boolean);
  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
  const params = [...visibility.params, ...search.params];
  const total = db.prepare('SELECT COUNT(*) AS count FROM service_catalog_items c ' + where).get(...params).count;
  const rows = db.prepare('SELECT c.* FROM service_catalog_items c ' + where + ' ORDER BY ' + parsed.orderBy + ' LIMIT ? OFFSET ?').all(...params, parsed.pagination.limit, parsed.pagination.offset);
  return res.json({ items: rows.map(catalogPayload), pagination: pagination(total, parsed.pagination.page, parsed.pagination.limit) });
});

router.get('/service-catalog/:id/form', (req, res) => {
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const item = getCatalogItem(id.value);
  if (!item) return fail(res, 404, 'Catalog item not found.');
  if (!canViewCatalog(req.user, item)) return fail(res, 403, 'This catalog item is not available to your account.');
  return res.json(getFormDefinition(item.category));
});

router.post('/admin/service-catalog', requireAuthAdmin, (req, res) => {
  const checked = validateCatalogItem(req.body);
  if (!checked.valid) return fail(res, 400, 'Catalog item validation failed.', checked.errors);
  const item = checked.value;
  const result = db.prepare(`
    INSERT INTO service_catalog_items(title, description, category, default_priority, estimated_cost, target_hours, audience, requires_approval, active, tags_json, created_by, updated_by)
    VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(item.title, item.description, item.category, item.defaultPriority, item.estimatedCost, item.targetHours, item.audience, item.requiresApproval ? 1 : 0, item.active ? 1 : 0, JSON.stringify(item.tags), req.user.id, req.user.id);
  return res.status(201).json(catalogPayload(db.prepare('SELECT * FROM service_catalog_items WHERE id = ?').get(result.lastInsertRowid)));
});

router.patch('/admin/service-catalog/:id', requireAuthAdmin, (req, res) => {
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const existing = getCatalogItem(id.value);
  if (!existing) return fail(res, 404, 'Catalog item not found.');
  const merged = { ...existing, ...req.body };
  const checked = validateCatalogItem(merged);
  if (!checked.valid) return fail(res, 400, 'Catalog item validation failed.', checked.errors);
  const item = checked.value;
  db.prepare(`
    UPDATE service_catalog_items SET title=?, description=?, category=?, default_priority=?,
      estimated_cost=?, target_hours=?, audience=?, requires_approval=?, active=?,
      tags_json=?, updated_by=?, updated_at=CURRENT_TIMESTAMP WHERE id=?
  `).run(item.title, item.description, item.category, item.defaultPriority, item.estimatedCost, item.targetHours, item.audience, item.requiresApproval ? 1 : 0, item.active ? 1 : 0, JSON.stringify(item.tags), req.user.id, id.value);
  return res.json(catalogPayload(db.prepare('SELECT * FROM service_catalog_items WHERE id = ?').get(id.value)));
});

router.get('/service-requests', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to view service requests.');
  const parsed = parseRequestQuery(req.query);
  if (!parsed.valid) return fail(res, 400, 'Invalid request filters.', parsed.errors);
  const filters = buildRequestWhere(parsed.filters, 'r');
  const visibility = isSupport(req.user) ? { sql: '', params: [] } : { sql: 'r.requester_id = ?', params: [req.user.id] };
  const clauses = [visibility.sql, filters.sql.replace(/^WHERE\s*/i, '')].filter(Boolean);
  const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
  const params = [...visibility.params, ...filters.params];
  const total = countRequests(where, params);
  const items = listRequests({ where, params, orderBy: parsed.orderBy.replace(/created_at/g, 'r.created_at').replace(/updated_at/g, 'r.updated_at').replace(/title/g, 'r.title').replace(/target_at/g, 'r.target_at').replace(/priority/g, 'r.priority').replace(/id/g, 'r.id'), limit: parsed.pagination.limit, offset: parsed.pagination.offset });
  return res.json({ items, pagination: pagination(total, parsed.pagination.page, parsed.pagination.limit) });
});

router.post('/service-requests', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in before submitting a request.');
  const checked = validateRequest(req.body);
  if (!checked.valid) return fail(res, 400, 'Request validation failed.', checked.errors);
  const item = getCatalogItem(checked.value.catalogItemId);
  if (!item) return fail(res, 404, 'Catalog item not found.');
  if (!canSubmitRequest(req.user, item)) return fail(res, 403, 'This catalog item is not available to your account.');
  const form = validateCategoryAnswers(item.category, checked.value.answers);
  if (!form.valid) return fail(res, 400, 'Please complete the service-specific form.', form.errors);
  const title = buildRequestTitle(item, checked.value.title);
  const targetAt = calculateServiceDueAt(new Date(), item.targetHours);
  const create = db.transaction(() => {
    const result = db.prepare(`
      INSERT INTO service_requests(catalog_item_id, requester_id, title, description, category, priority, status, estimated_cost, target_at)
      VALUES(?, ?, ?, ?, ?, ?, 'Draft', ?, ?)
    `).run(item.id, req.user.id, title, checked.value.description, item.category, checked.value.priority || item.defaultPriority, item.estimatedCost, targetAt);
    saveAnswers(result.lastInsertRowid, form.value);
    insertEvent(result.lastInsertRowid, req.user.id, 'created', '', 'Draft', 'Request created from service catalog.');
    return result.lastInsertRowid;
  });
  const id = create();
  return res.status(201).json(requestPayload(getRequest(id)));
});

router.get('/service-requests/:id', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to view this request.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  if (!canViewRequest(req.user, request)) return fail(res, 403, 'You cannot view this service request.');
  return res.json(requestPayload(request));
});

router.post('/service-requests/:id/submit', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in before submitting this request.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  if (request.requesterId !== req.user.id && !isSupport(req.user)) return fail(res, 403, 'Only the requester or support team can submit this request.');
  const item = getCatalogItem(request.catalogItemId);
  const plan = approvalPlan(item, req.user, { costThreshold: 500, steps: [{ role: 'manager', label: 'Manager review' }, { role: 'admin', label: 'Service owner approval', required: true }] });
  if (plan.valid === false) return fail(res, 400, 'Approval policy is invalid.', plan.errors);
  const approvals = plan.required ? plan.steps : [];
  const outcome = submitRequest(request, approvals, req.user.id);
  if (!outcome.valid) return fail(res, 409, 'This request cannot be submitted.', [outcome.reason]);
  const apply = db.transaction(() => {
    if (approvals.length) insertApprovals(id.value, approvals);
    db.prepare('UPDATE service_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(outcome.status, id.value);
    insertEvent(id.value, req.user.id, 'submitted', request.status, outcome.status, 'Request submitted for fulfillment.');
  });
  apply();
  return res.json(requestPayload(getRequest(id.value)));
});

router.post('/service-requests/:id/approvals/:approvalId', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to approve requests.');
  const id = safeId(req.params.id);
  const approvalId = safeId(req.params.approvalId);
  if (!id.valid || !approvalId.valid) return fail(res, 400, 'Invalid request or approval ID.');
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  const approval = request.approvals.find((item) => item.id === approvalId.value);
  if (!approval) return fail(res, 404, 'Approval step not found.');
  if (!canApprove(req.user, approval)) return fail(res, 403, 'You are not an eligible approver for this step.');
  const checked = validateApproval(req.body);
  if (!checked.valid) return fail(res, 400, 'Approval validation failed.', checked.errors);
  const outcome = decideRequestApproval(request, request.approvals, approvalId.value, checked.value.decision, req.user.id, checked.value.note);
  if (!outcome.valid) return fail(res, 409, 'Approval could not be recorded.', [outcome.reason]);
  const apply = db.transaction(() => {
    db.prepare('UPDATE service_request_approvals SET decision=?, decided_by=?, decided_at=CURRENT_TIMESTAMP, note=? WHERE id=? AND request_id=? AND decision=\'Pending\'')
      .run(checked.value.decision, req.user.id, checked.value.note, approvalId.value, id.value);
    db.prepare('UPDATE service_requests SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(outcome.status, id.value);
    insertEvent(id.value, req.user.id, 'approval_' + checked.value.decision.toLowerCase(), request.status, outcome.status, checked.value.note);
  });
  apply();
  return res.json(requestPayload(getRequest(id.value)));
});

router.post('/service-requests/:id/fulfill', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to fulfill requests.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  if (!canFulfill(req.user, request)) return fail(res, 403, 'Only support agents can fulfill approved requests.');
  const checked = validateFulfillment(req.body);
  if (!checked.valid) return fail(res, 400, 'Fulfillment validation failed.', checked.errors);
  const outcome = completeFulfillment(request, req.user.id, checked.value.note, checked.value.reference);
  if (!outcome.valid) return fail(res, 409, 'Request cannot be fulfilled.', [outcome.reason]);
  const actualCost = Number(req.body.actualCost ?? request.estimatedCost);
  if (!Number.isFinite(actualCost) || actualCost < 0 || actualCost > 100000000) return fail(res, 400, 'Actual cost must be a non-negative amount.');
  const apply = db.transaction(() => {
    db.prepare('UPDATE service_requests SET status=\'Fulfilled\', actual_cost=?, completed_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(actualCost, id.value);
    insertEvent(id.value, req.user.id, 'fulfilled', request.status, 'Fulfilled', checked.value.note);
  });
  apply();
  return res.json(requestPayload(getRequest(id.value)));
});

router.post('/service-requests/:id/cancel', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to cancel requests.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  if (!canCancelRequest(req.user, request)) return fail(res, 403, 'You cannot cancel this request.');
  const reason = typeof req.body.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
  const outcome = cancelRequest(request, req.user.id, reason);
  if (!outcome.valid) return fail(res, 409, 'Request cannot be cancelled.', [outcome.reason]);
  db.transaction(() => {
    db.prepare('UPDATE service_requests SET status=\'Cancelled\', updated_at=CURRENT_TIMESTAMP WHERE id=?').run(id.value);
    insertEvent(id.value, req.user.id, 'cancelled', request.status, 'Cancelled', reason);
  })();
  return res.json(requestPayload(getRequest(id.value)));
});

router.get('/service-requests/:id/events', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to view request history.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  if (!canViewRequest(req.user, request)) return fail(res, 403, 'You cannot view this request history.');
  return res.json({ items: listEvents(id.value) });
});

router.get('/service-requests/:id/comments', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to view request comments.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  if (!canViewRequest(req.user, request)) return fail(res, 403, 'You cannot view this request.');
  return res.json({ items: listComments(id.value, isSupport(req.user)) });
});

router.post('/service-requests/:id/comments', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to comment on requests.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  const visibility = req.body.visibility === 'internal' ? 'internal' : 'public';
  if (!canComment(req.user, request, visibility)) return fail(res, 403, 'You cannot add this comment.');
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (!body || body.length > 3000) return fail(res, 400, 'Comment must contain between 1 and 3000 characters.');
  const result = db.prepare('INSERT INTO service_request_comments(request_id, author_id, visibility, body) VALUES(?, ?, ?, ?)').run(id.value, req.user.id, visibility, body);
  insertEvent(id.value, req.user.id, 'commented', '', visibility, 'Request comment added.');
  return res.status(201).json(db.prepare('SELECT c.*, u.name AS author_name FROM service_request_comments c JOIN users u ON u.id=c.author_id WHERE c.id=?').get(result.lastInsertRowid));
});



router.post('/service-requests/bulk/assign', (req, res) => {
  if (!isSupport(req.user)) return fail(res, 403, 'Support access is required.');
  const checked = validateBulkAssignment(req.body);
  if (!checked.valid) return fail(res, 400, 'Bulk assignment validation failed.', checked.errors);
  if (checked.value.assigneeId !== null) {
    const assignee = db.prepare("SELECT id FROM users WHERE id=? AND role IN ('agent','admin')").get(checked.value.assigneeId);
    if (!assignee) return fail(res, 400, 'Assignee must be an active support team member.');
  }
  const placeholders = checked.value.requestIds.map(() => '?').join(',');
  const rows = db.prepare("SELECT id, requester_id, title, status, assigned_to FROM service_requests WHERE id IN (" + placeholders + ")").all(...checked.value.requestIds);
  if (rows.length !== checked.value.requestIds.length) return fail(res, 404, 'One or more service requests were not found; no assignments were changed.');
  const plan = planBulkAssignment(rows.map((row) => ({ id: row.id, status: row.status, assignedTo: row.assigned_to })), checked.value.assigneeId);
  if (!plan.valid) return fail(res, 409, 'Bulk assignment cannot be applied.', [plan.reason]);
  const apply = db.transaction(() => {
    for (const change of plan.changes) {
      db.prepare('UPDATE service_requests SET assigned_to=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(change.assigneeId, change.requestId);
      insertEvent(change.requestId, req.user.id, 'assigned', change.previousAssigneeId, change.assigneeId, checked.value.note);
    }
  });
  apply();
  return res.json({ updated: plan.changes.length, requestIds: plan.changes.map((change) => change.requestId), assigneeId: checked.value.assigneeId });
});

router.get('/service-requests/:id/assignment-recommendations', (req, res) => {
  if (!isSupport(req.user)) return fail(res, 403, 'Support access is required.');
  const id = safeId(req.params.id);
  if (!id.valid) return fail(res, 400, id.error);
  const request = getRequest(id.value);
  if (!request) return fail(res, 404, 'Service request not found.');
  const agents = db.prepare("SELECT u.id, u.name, u.email, COALESCE(a.status, 'available') AS availability FROM users u LEFT JOIN agent_availability a ON a.user_id=u.id WHERE u.role IN ('agent','admin') ORDER BY u.name").all();
  const activeCounts = db.prepare("SELECT assigned_to, COUNT(*) AS total FROM service_requests WHERE status IN ('Submitted','Awaiting Approval','Approved','In Progress','Waiting for Requester') AND assigned_to IS NOT NULL GROUP BY assigned_to").all();
  const overdueCounts = db.prepare("SELECT assigned_to, COUNT(*) AS total FROM service_requests WHERE status IN ('Submitted','Awaiting Approval','Approved','In Progress','Waiting for Requester') AND target_at IS NOT NULL AND julianday(target_at)<julianday('now') AND assigned_to IS NOT NULL GROUP BY assigned_to").all();
  const ticketCounts = db.prepare("SELECT assigned_to, COUNT(*) AS total FROM tickets WHERE status NOT IN ('Resolved','Closed') AND assigned_to IS NOT NULL GROUP BY assigned_to").all();
  const skillRows = db.prepare('SELECT user_id, skill FROM agent_skills ORDER BY skill').all();
  const activeMap = new Map(activeCounts.map((row) => [row.assigned_to, row.total]));
  const overdueMap = new Map(overdueCounts.map((row) => [row.assigned_to, row.total]));
  const ticketMap = new Map(ticketCounts.map((row) => [row.assigned_to, row.total]));
  const skillMap = new Map();
  for (const row of skillRows) {
    if (!skillMap.has(row.user_id)) skillMap.set(row.user_id, []);
    skillMap.get(row.user_id).push(row.skill);
  }
  const enriched = agents.map((agent) => ({
    ...agent,
    skills: skillMap.get(agent.id) || [],
    activeRequests: activeMap.get(agent.id) || 0,
    activeTickets: ticketMap.get(agent.email) || 0,
    overdueRequests: overdueMap.get(agent.id) || 0,
    maxCapacity: 12
  }));
  const recommendations = rankServiceAgents(enriched, request.category);
  return res.json({
    requestId: id.value,
    category: request.category,
    summary: recommendationSummary(recommendations),
    recommendations
  });
});

router.get('/admin/service-catalog/analytics', (req, res) => {
  if (!req.user) return fail(res, 401, 'Sign in to view catalog analytics.');
  if (!canReadAnalytics(req.user)) return fail(res, 403, 'Support access is required.');
  const records = listAllRequestsForAnalytics();
  return res.json(summarize(records));
});

function requireAuthAdmin(req, res, next) {
  if (!req.user) return fail(res, 401, 'Sign in to manage the service catalog.');
  if (!canManageCatalog(req.user)) return fail(res, 403, 'Administrator access is required.');
  return next();
}

module.exports = router;
