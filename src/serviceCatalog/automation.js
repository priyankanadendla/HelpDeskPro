'use strict';

const TERMINAL = new Set(['Rejected', 'Fulfilled', 'Cancelled']);
const ACTIVE = new Set(['Submitted', 'Awaiting Approval', 'Approved', 'In Progress', 'Waiting for Requester']);

function asDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function hoursBetween(start, end) {
  const from = asDate(start);
  const to = asDate(end);
  if (!from || !to || to < from) return null;
  return (to.getTime() - from.getTime()) / 3600000;
}

function isOverdue(request, now = new Date()) {
  if (!request || TERMINAL.has(request.status)) return false;
  const due = asDate(request.targetAt);
  const current = asDate(now);
  return Boolean(due && current && due.getTime() < current.getTime());
}

function ageHours(request, now = new Date()) {
  return request ? hoursBetween(request.createdAt, now) : null;
}

function remainingHours(request, now = new Date()) {
  if (!request || !request.targetAt || TERMINAL.has(request.status)) return null;
  return hoursBetween(now, request.targetAt);
}

function urgencyBand(request, now = new Date()) {
  if (!request || TERMINAL.has(request.status)) return 'terminal';
  const remaining = remainingHours(request, now);
  if (remaining === null || remaining <= 0) return 'overdue';
  if (remaining <= 2) return 'critical';
  if (remaining <= 8) return 'high';
  if (remaining <= 24) return 'medium';
  return 'normal';
}

function escalationLevel(request, now = new Date(), thresholds = [0, 4, 12, 24]) {
  if (!request || TERMINAL.has(request.status)) return 0;
  const overdueBy = hoursBetween(request.targetAt, now);
  if (overdueBy === null || overdueBy < 0) return 0;
  let level = 0;
  for (let index = 0; index < thresholds.length; index += 1) {
    if (overdueBy >= thresholds[index]) level = index + 1;
  }
  return level;
}

function buildEscalationPlan(request, options = {}) {
  const now = options.now || new Date();
  const level = escalationLevel(request, now, options.thresholds);
  if (!level) return { eligible: false, level: 0, actions: [] };
  const actions = [];
  if (level >= 1) actions.push({ type: 'notify_assignee', audience: 'assignee', priority: 'normal' });
  if (level >= 2) actions.push({ type: 'notify_team_lead', audience: 'team_lead', priority: 'high' });
  if (level >= 3) actions.push({ type: 'notify_manager', audience: 'manager', priority: 'high' });
  if (level >= 4) actions.push({ type: 'management_digest', audience: 'management', priority: 'urgent' });
  return {
    eligible: true,
    level,
    overdueHours: Math.max(0, Math.round((hoursBetween(request.targetAt, now) || 0) * 100) / 100),
    actions
  };
}

function notificationKey(requestId, action, level, day) {
  return ['service-request', requestId, action, level, day].join(':');
}

function buildAutomationCandidates(requests, options = {}) {
  const now = asDate(options.now || new Date()) || new Date();
  const day = now.toISOString().slice(0, 10);
  const candidates = [];
  for (const request of requests || []) {
    if (!request || !ACTIVE.has(request.status)) continue;
    const plan = buildEscalationPlan(request, { now, thresholds: options.thresholds });
    if (!plan.eligible) continue;
    for (const action of plan.actions) {
      candidates.push({
        requestId: request.id,
        requesterId: request.requesterId,
        assigneeId: request.assignedTo || null,
        action: action.type,
        audience: action.audience,
        priority: action.priority,
        level: plan.level,
        overdueHours: plan.overdueHours,
        idempotencyKey: notificationKey(request.id, action.type, plan.level, day)
      });
    }
  }
  return candidates;
}

function deduplicateCandidates(candidates, alreadySent = new Set()) {
  const seen = new Set(alreadySent);
  const result = [];
  for (const candidate of candidates || []) {
    if (!candidate || typeof candidate.idempotencyKey !== 'string') continue;
    if (seen.has(candidate.idempotencyKey)) continue;
    seen.add(candidate.idempotencyKey);
    result.push(candidate);
  }
  return result;
}

function buildRequesterReminder(request, options = {}) {
  if (!request || request.status !== 'Waiting for Requester') return null;
  const age = ageHours(request, options.now || new Date());
  const threshold = Number(options.remindAfterHours ?? 48);
  if (age === null || age < threshold) return null;
  return {
    requestId: request.id,
    requesterId: request.requesterId,
    type: 'requester_response_reminder',
    ageHours: Math.round(age * 100) / 100,
    idempotencyKey: notificationKey(request.id, 'requester-response', 1, (asDate(options.now || new Date()) || new Date()).toISOString().slice(0, 10))
  };
}

function buildStaleRequestReport(requests, options = {}) {
  const now = options.now || new Date();
  const threshold = Number(options.staleAfterHours ?? 72);
  return (requests || []).filter((request) => ACTIVE.has(request.status))
    .map((request) => ({ requestId: request.id, title: request.title, status: request.status, assignedTo: request.assignedTo || null, ageHours: ageHours(request, now), overdue: isOverdue(request, now) }))
    .filter((item) => item.ageHours !== null && item.ageHours >= threshold)
    .sort((a, b) => b.ageHours - a.ageHours || a.requestId - b.requestId);
}

function calculateTargetAt(createdAt, targetHours, options = {}) {
  const start = asDate(createdAt);
  const duration = Number(targetHours);
  if (!start || !Number.isFinite(duration) || duration < 1 || duration > 8760) throw new RangeError('A valid creation date and target duration are required.');
  const due = new Date(start.getTime() + duration * 3600000);
  if (Array.isArray(options.holidays) && options.holidays.length) {
    let extraDays = 0;
    while (options.holidays.includes(due.toISOString().slice(0, 10)) && extraDays < 14) {
      due.setUTCDate(due.getUTCDate() + 1);
      extraDays += 1;
    }
  }
  return due.toISOString();
}

function calculateQueueHealth(requests, now = new Date()) {
  const list = requests || [];
  const active = list.filter((item) => ACTIVE.has(item.status));
  const overdue = active.filter((item) => isOverdue(item, now));
  const unassigned = active.filter((item) => !item.assignedTo);
  const awaitingApproval = active.filter((item) => item.status === 'Awaiting Approval');
  const waitingForRequester = active.filter((item) => item.status === 'Waiting for Requester');
  const ages = active.map((item) => ageHours(item, now)).filter((value) => value !== null);
  const averageAge = ages.length ? ages.reduce((sum, value) => sum + value, 0) / ages.length : 0;
  return {
    total: list.length,
    active: active.length,
    overdue: overdue.length,
    unassigned: unassigned.length,
    awaitingApproval: awaitingApproval.length,
    waitingForRequester: waitingForRequester.length,
    averageActiveAgeHours: Math.round(averageAge * 100) / 100,
    overdueRate: active.length ? Math.round((overdue.length / active.length) * 10000) / 100 : 0
  };
}

function buildSlaBuckets(requests, now = new Date()) {
  const buckets = { overdue: [], dueWithinTwoHours: [], dueWithinEightHours: [], dueLater: [], noTarget: [], completed: [] };
  for (const request of requests || []) {
    if (TERMINAL.has(request.status)) {
      buckets.completed.push(request.id);
      continue;
    }
    const remaining = remainingHours(request, now);
    if (remaining === null) buckets.noTarget.push(request.id);
    else if (remaining <= 0) buckets.overdue.push(request.id);
    else if (remaining <= 2) buckets.dueWithinTwoHours.push(request.id);
    else if (remaining <= 8) buckets.dueWithinEightHours.push(request.id);
    else buckets.dueLater.push(request.id);
  }
  return buckets;
}

function prioritizeQueue(requests, now = new Date()) {
  const rank = { overdue: 0, critical: 1, high: 2, medium: 3, normal: 4, terminal: 5 };
  return [...(requests || [])].sort((left, right) => {
    const band = rank[urgencyBand(left, now)] - rank[urgencyBand(right, now)];
    if (band) return band;
    const priority = ['Urgent', 'High', 'Medium', 'Low'].indexOf(left.priority) - ['Urgent', 'High', 'Medium', 'Low'].indexOf(right.priority);
    if (priority) return priority;
    return new Date(left.createdAt || 0) - new Date(right.createdAt || 0);
  });
}

function shouldSendReminder(request, sentAt, options = {}) {
  const last = asDate(sentAt);
  const now = asDate(options.now || new Date()) || new Date();
  const minimumGap = Number(options.minimumGapHours ?? 24);
  if (!request || TERMINAL.has(request.status)) return false;
  if (!last) return true;
  return now.getTime() - last.getTime() >= minimumGap * 3600000;
}

function buildWeeklyDigest(requests, options = {}) {
  const now = asDate(options.now || new Date()) || new Date();
  const start = new Date(now);
  start.setUTCDate(start.getUTCDate() - 7);
  const recent = (requests || []).filter((item) => {
    const created = asDate(item.createdAt);
    return created && created >= start && created <= now;
  });
  return {
    periodStart: start.toISOString(),
    periodEnd: now.toISOString(),
    created: recent.length,
    fulfilled: recent.filter((item) => item.status === 'Fulfilled').length,
    rejected: recent.filter((item) => item.status === 'Rejected').length,
    cancelled: recent.filter((item) => item.status === 'Cancelled').length,
    overdueNow: recent.filter((item) => isOverdue(item, now)).length,
    topCategories: recent.reduce((counts, item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
      return counts;
    }, {})
  };
}

module.exports = {
  ACTIVE, TERMINAL, asDate, hoursBetween, isOverdue, ageHours, remainingHours,
  urgencyBand, escalationLevel, buildEscalationPlan, notificationKey,
  buildAutomationCandidates, deduplicateCandidates, buildRequesterReminder,
  buildStaleRequestReport, calculateTargetAt, calculateQueueHealth,
  buildSlaBuckets, prioritizeQueue, shouldSendReminder, buildWeeklyDigest
};
