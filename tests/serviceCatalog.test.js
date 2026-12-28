'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const domain = require('../src/serviceCatalog/domain');
const policy = require('../src/serviceCatalog/policy');
const workflow = require('../src/serviceCatalog/workflow');
const query = require('../src/serviceCatalog/query');
const analytics = require('../src/serviceCatalog/analytics');
const automation = require('../src/serviceCatalog/automation');
const forms = require('../src/serviceCatalog/forms');
const reporting = require('../src/serviceCatalog/reporting');

const requester = { id: 7, role: 'user' };
const agent = { id: 8, role: 'agent' };
const admin = { id: 1, role: 'admin' };
const catalogItem = {
  id: 4, title: 'VPN access', description: 'Remote access', category: 'Network',
  defaultPriority: 'High', estimatedCost: 100, targetHours: 24,
  audience: 'All', requiresApproval: false, active: true
};

test('catalog validation normalizes text and tags without mutating input', () => {
  const input = { ...catalogItem, title: '  VPN access  ', tags: ['Remote', 'remote', 'Network'] };
  const result = domain.validateCatalogItem(input);
  assert.equal(result.valid, true);
  assert.equal(result.value.title, 'VPN access');
  assert.deepEqual(result.value.tags, ['Remote', 'Network']);
  assert.equal(input.title, '  VPN access  ');
});

test('catalog validation rejects malformed costs, priorities and control characters', () => {
  assert.equal(domain.validateCatalogItem({ ...catalogItem, estimatedCost: -1 }).valid, false);
  assert.equal(domain.validateCatalogItem({ ...catalogItem, defaultPriority: 'Critical' }).valid, false);
  assert.equal(domain.cleanText('hello\\u0000world', 30, 'Title').valid, false);
});

test('request validation bounds answer count, keys and nested values', () => {
  assert.equal(domain.validateRequest({ catalogItemId: 1, priority: 'Low', answers: [] }).valid, false);
  assert.equal(domain.normalizeAnswers({ 'bad key': 'value' }).valid, false);
  assert.equal(domain.normalizeAnswers({ duration: 12, enabled: true, choices: ['a', 'b'] }).valid, true);
});

test('approval validation requires a reason when rejecting', () => {
  assert.equal(domain.validateApproval({ decision: 'Rejected' }).valid, false);
  assert.deepEqual(domain.validateApproval({ decision: 'Approved', note: 'Looks good' }).value, { decision: 'Approved', note: 'Looks good' });
});

test('state machine prevents skipping submission and reopening terminal requests', () => {
  assert.equal(domain.validateTransition('Draft', 'Fulfilled').valid, false);
  assert.equal(domain.validateTransition('Fulfilled', 'Cancelled').valid, false);
  assert.equal(domain.validateTransition('Draft', 'Submitted').valid, true);
});

test('submit request moves through submitted state to approved when no approvals exist', () => {
  const draft = { id: 2, status: 'Draft', requesterId: 7 };
  const result = workflow.submitRequest(draft, [], 7, '2026-12-28T10:00:00.000Z');
  assert.equal(result.valid, true);
  assert.equal(result.status, 'Approved');
  assert.equal(result.request.status, 'Approved');
  assert.equal(draft.status, 'Draft');
});

test('approval plan creates ordered steps only when approval is needed', () => {
  assert.equal(workflow.approvalPlan(catalogItem, requester).required, false);
  const required = workflow.approvalPlan({ ...catalogItem, requiresApproval: true }, requester, {
    steps: [{ role: 'manager', label: 'Manager' }, { role: 'admin', label: 'Owner' }]
  });
  assert.equal(required.required, true);
  assert.deepEqual(required.steps.map((step) => step.sequence), [1, 2]);
});

test('approval decisions are sequential and rejection requires a note', () => {
  const approvals = [
    { id: 10, sequence: 1, decision: 'Pending' },
    { id: 11, sequence: 2, decision: 'Pending' }
  ];
  const outOfOrder = workflow.recordApprovalDecision(approvals, 11, 'Approved', 1, '');
  assert.equal(outOfOrder.reason, 'approval_out_of_order');
  const first = workflow.recordApprovalDecision(approvals, 10, 'Approved', 1, '');
  assert.equal(first.valid, true);
  const rejected = workflow.recordApprovalDecision(first.approvals, 11, 'Rejected', 1, '');
  assert.equal(rejected.reason, 'rejection_note_required');
});

test('policy limits internal comments and inactive catalog visibility', () => {
  assert.equal(policy.canViewCatalog(requester, { ...catalogItem, active: false }), false);
  assert.equal(policy.canViewCatalog(admin, { ...catalogItem, active: false }), true);
  assert.equal(policy.canComment(requester, { requesterId: 7 }, 'internal'), false);
  assert.equal(policy.canComment(agent, { requesterId: 7 }, 'internal'), true);
});

test('query parser bounds pagination and escapes wildcard characters', () => {
  assert.equal(query.parseRequestQuery({ page: '0' }).valid, false);
  assert.equal(query.parseCatalogQuery({ limit: '500' }).valid, false);
  assert.equal(query.escapeLike('100%_safe'), '100\\%\\_safe');
  const parsed = query.parseRequestQuery({ page: '2', limit: '10', sort: 'priority' });
  assert.equal(parsed.valid, true);
  assert.equal(parsed.pagination.offset, 10);
});

test('request summary reports fulfillment, overdue and spend metrics', () => {
  const records = [
    { id: 1, status: 'Fulfilled', category: 'Network', priority: 'High', createdAt: '2026-12-01T00:00:00Z', completedAt: '2026-12-01T03:00:00Z', estimatedCost: 100, actualCost: 120 },
    { id: 2, status: 'In Progress', category: 'Hardware', priority: 'Urgent', createdAt: '2026-12-02T00:00:00Z', targetAt: '2026-12-02T01:00:00Z', estimatedCost: 50 }
  ];
  const result = analytics.summarize(records, { now: '2026-12-03T00:00:00Z' });
  assert.equal(result.total, 2);
  assert.equal(result.fulfilled, 1);
  assert.equal(result.overdue, 1);
  assert.equal(result.estimatedSpend, 170);
  assert.equal(result.p90FulfillmentHours, 3);
});

test('percentile handles interpolation and validates its fraction', () => {
  assert.equal(analytics.percentile([1, 2, 3, 4], 0.5), 2.5);
  assert.throws(() => analytics.percentile([1], 1.5), RangeError);
});

test('trend builder returns stable daily buckets for an explicit date', () => {
  const trend = analytics.buildTrend([{ status: 'Fulfilled', createdAt: '2026-12-27T08:00:00Z', completedAt: '2026-12-27T10:00:00Z' }], {
    days: 2, now: '2026-12-28T12:00:00Z'
  });
  assert.equal(trend.length, 2);
  assert.equal(trend[0].created, 1);
  assert.equal(trend[0].fulfilled, 1);
});

test('escalation plan is deterministic and idempotency keys are stable', () => {
  const request = { id: 12, status: 'In Progress', targetAt: '2026-12-27T00:00:00Z', createdAt: '2026-12-26T00:00:00Z' };
  const plan = automation.buildEscalationPlan(request, { now: '2026-12-28T00:00:00Z' });
  assert.equal(plan.eligible, true);
  assert.equal(plan.level, 4);
  const candidates = automation.buildAutomationCandidates([request], { now: '2026-12-28T00:00:00Z' });
  assert.equal(automation.deduplicateCandidates(candidates, new Set([candidates[0].idempotencyKey])).length, candidates.length - 1);
});

test('terminal requests are not escalated or included in active queue health', () => {
  const request = { id: 1, status: 'Fulfilled', targetAt: '2026-12-20T00:00:00Z', createdAt: '2026-12-01T00:00:00Z' };
  assert.equal(automation.isOverdue(request, '2026-12-28T00:00:00Z'), false);
  assert.equal(automation.buildEscalationPlan(request, { now: '2026-12-28T00:00:00Z' }).eligible, false);
  assert.equal(automation.calculateQueueHealth([request]).active, 0);
});

test('category forms validate required values, select options and reject unknown keys', () => {
  const invalid = forms.validateCategoryAnswers('Network', { resource: 'Satellite' });
  assert.equal(invalid.valid, false);
  const valid = forms.validateCategoryAnswers('Network', { resource: 'VPN', durationDays: 30 });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.value, { resource: 'VPN', durationDays: 30 });
  assert.equal(forms.validateCategoryAnswers('Network', { resource: 'VPN', unexpected: 'x' }).valid, false);
});

test('custom form definition parser rejects duplicate field keys', () => {
  const definition = { fields: [
    { key: 'asset', label: 'Asset', type: 'text' },
    { key: 'asset', label: 'Second asset', type: 'text' }
  ] };
  assert.equal(forms.parseFormDefinition(JSON.stringify(definition)).valid, false);
});

test('CSV export protects spreadsheet formula cells and quotes commas', () => {
  const csv = reporting.toCsv([{ title: '=HYPERLINK("x")', category: 'Network, Access' }], [
    ['title', 'Title'], ['category', 'Category']
  ]);
  assert.match(csv, /"'=HYPERLINK/);
  assert.match(csv, /"Network, Access"/);
});

test('date range and category report reject invalid dates and summarize costs', () => {
  assert.equal(reporting.parseDateRange({ from: 'not-a-date' }).valid, false);
  const report = reporting.buildReportBundle([
    { category: 'Network', status: 'Fulfilled', priority: 'High', createdAt: '2026-12-01T00:00:00Z', estimatedCost: 50, actualCost: 60 }
  ]);
  assert.equal(report.total, 1);
  assert.equal(report.cost.difference, 10);
  assert.equal(report.categories[0].category, 'Network');
});

const sla = require('../src/serviceCatalog/sla');

test('service calendar skips weekends and respects configured working hours', () => {
  const due = sla.calculateServiceDueAt('2026-12-25T10:00:00', 8);
  const date = new Date(due);
  assert.equal(date.getDay(), 1);
  assert.equal(date.getHours(), 10);
});

test('business-minute calculation excludes non-working days and out-of-hours time', () => {
  const minutes = sla.businessMinutesRemaining('2026-12-27T08:00:00', '2026-12-28T10:00:00');
  assert.equal(minutes, 60);
});

test('SLA pause adjustment extends the target by recorded pause time', () => {
  const adjusted = sla.adjustedTargetAt('2026-12-28T12:00:00Z', [
    { startedAt: '2026-12-28T10:00:00Z', endedAt: '2026-12-28T11:30:00Z' }
  ]);
  assert.equal(adjusted, '2026-12-28T13:30:00.000Z');
});

const assignment = require('../src/serviceCatalog/assignment');

test('agent recommendations reward matching skills and available capacity', () => {
  const ranked = assignment.rankServiceAgents([
    { id: 2, name: 'Busy specialist', availability: 'busy', skills: ['Network'], activeRequests: 9, activeTickets: 3 },
    { id: 3, name: 'Available specialist', availability: 'available', skills: ['Network'], activeRequests: 1, activeTickets: 0 },
    { id: 4, name: 'Available generalist', availability: 'available', skills: ['Hardware'], activeRequests: 0 }
  ], 'Network');
  assert.equal(ranked[0].id, 3);
  assert.equal(assignment.recommendationSummary(ranked).recommendedAgentId, 3);
});

test('agent recommendation ranking is stable and does not mutate source data', () => {
  const agents = [{ id: 9, name: 'A', availability: 'available', skills: [], activeRequests: 1 }];
  const snapshot = JSON.stringify(agents);
  const ranked = assignment.rankServiceAgents(agents, 'Other');
  assert.equal(ranked[0].id, 9);
  assert.equal(JSON.stringify(agents), snapshot);
});

const bulkOperations = require('../src/serviceCatalog/bulkOperations');

test('bulk assignment validation rejects duplicate and oversized request selections', () => {
  assert.equal(bulkOperations.validateBulkAssignment({ requestIds: [1, 1], assigneeId: 2 }).valid, false);
  assert.equal(bulkOperations.validateBulkAssignment({ requestIds: [], assigneeId: 2 }).valid, false);
  assert.equal(bulkOperations.validateBulkAssignment({ requestIds: [1, 2], assigneeId: null }).valid, true);
});

test('bulk assignment planner rejects terminal requests and skips unchanged assignments', () => {
  const terminal = bulkOperations.planBulkAssignment([{ id: 1, status: 'Fulfilled', assignedTo: 2 }], 3);
  assert.equal(terminal.reason, 'terminal_requests_included');
  const plan = bulkOperations.planBulkAssignment([
    { id: 1, status: 'In Progress', assignedTo: 2 },
    { id: 2, status: 'Approved', assignedTo: 3 }
  ], 3);
  assert.equal(plan.valid, true);
  assert.equal(plan.changes.length, 1);
  assert.equal(plan.changes[0].requestId, 1);
});
