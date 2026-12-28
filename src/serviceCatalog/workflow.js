'use strict';

const { transitionRequest, normalizeApprovalSteps, isTerminalState } = require('./domain');

function approvalPlan(item, requester, policy = {}) {
  const steps = Array.isArray(policy.steps) ? policy.steps : [];
  const costThreshold = Number(policy.costThreshold ?? 500);
  const cost = Number(item.estimatedCost || 0);
  const required = Boolean(item.requiresApproval) || cost >= costThreshold;
  if (!required) return { required: false, steps: [] };
  const normalized = normalizeApprovalSteps(steps.length ? steps : [{ role: 'manager', label: 'Manager approval' }]);
  if (!normalized.valid) return normalized;
  return { required: true, steps: normalized.value.map((step) => ({ ...step, requesterId: requester.id, decision: 'Pending', decidedAt: null, note: '' })) };
}

function nextApprovalStep(approvals) {
  const ordered = [...(approvals || [])].sort((a, b) => a.sequence - b.sequence);
  for (const approval of ordered) {
    if (approval.decision === 'Rejected') return { complete: true, rejected: true, approval };
    if (approval.decision === 'Pending') return { complete: false, rejected: false, approval };
  }
  return { complete: true, rejected: false, approval: null };
}

function recordApprovalDecision(approvals, approvalId, decision, actorId, note, now = new Date().toISOString()) {
  const list = (approvals || []).map((item) => ({ ...item }));
  const target = list.find((item) => Number(item.id) === Number(approvalId));
  if (!target) return { valid: false, reason: 'approval_not_found', approvals: list };
  if (target.decision !== 'Pending') return { valid: false, reason: 'approval_already_decided', approvals: list };
  const next = nextApprovalStep(list);
  if (!next.approval || Number(next.approval.id) !== Number(approvalId)) return { valid: false, reason: 'approval_out_of_order', approvals: list };
  if (!['Approved', 'Rejected'].includes(decision)) return { valid: false, reason: 'invalid_decision', approvals: list };
  if (decision === 'Rejected' && !String(note || '').trim()) return { valid: false, reason: 'rejection_note_required', approvals: list };
  target.decision = decision;
  target.decidedBy = actorId;
  target.decidedAt = now;
  target.note = String(note || '').trim();
  return { valid: true, approvals: list, progress: nextApprovalStep(list) };
}

function deriveStatusAfterApproval(approvals) {
  const progress = nextApprovalStep(approvals);
  if (!progress.complete) return 'Awaiting Approval';
  return progress.rejected ? 'Rejected' : 'Approved';
}

function submitRequest(request, approvals, actorId, now = new Date().toISOString()) {
  if (!request || request.status !== 'Draft') return { valid: false, reason: 'request_not_draft' };
  const submitted = transitionRequest(request, 'Submitted', { actorId, now });
  if (!submitted.valid) return submitted;
  const target = approvals && approvals.length ? 'Awaiting Approval' : 'Approved';
  const changed = transitionRequest(submitted.request, target, { actorId, now });
  if (!changed.valid) return changed;
  return { valid: true, request: changed.request, approvals: approvals || [], status: target };
}

function decideRequestApproval(request, approvals, approvalId, decision, actorId, note, now = new Date().toISOString()) {
  if (!request || request.status !== 'Awaiting Approval') return { valid: false, reason: 'request_not_awaiting_approval' };
  const result = recordApprovalDecision(approvals, approvalId, decision, actorId, note, now);
  if (!result.valid) return result;
  const status = deriveStatusAfterApproval(result.approvals);
  const changed = status === request.status ? { valid: true, request } : transitionRequest(request, status, { actorId, now });
  if (!changed.valid) return changed;
  return { valid: true, request: changed.request, approvals: result.approvals, status, progress: result.progress };
}

function beginFulfillment(request, actorId, now = new Date().toISOString()) {
  if (!request || !['Approved', 'In Progress'].includes(request.status)) return { valid: false, reason: 'request_not_approved' };
  const changed = transitionRequest(request, 'In Progress', { actorId, now });
  return changed.valid ? { valid: true, request: changed.request } : changed;
}

function pauseFulfillment(request, actorId, reason, now = new Date().toISOString()) {
  if (!request || request.status !== 'In Progress') return { valid: false, reason: 'request_not_in_progress' };
  if (!String(reason || '').trim()) return { valid: false, reason: 'pause_reason_required' };
  const changed = transitionRequest(request, 'Waiting for Requester', { actorId, now });
  return changed.valid ? { valid: true, request: changed.request, reason: String(reason).trim() } : changed;
}

function resumeFulfillment(request, actorId, now = new Date().toISOString()) {
  if (!request || request.status !== 'Waiting for Requester') return { valid: false, reason: 'request_not_waiting' };
  const changed = transitionRequest(request, 'In Progress', { actorId, now });
  return changed.valid ? { valid: true, request: changed.request } : changed;
}

function completeFulfillment(request, actorId, note, reference, now = new Date().toISOString()) {
  if (!request || !['Approved', 'In Progress'].includes(request.status)) return { valid: false, reason: 'request_not_fulfillable' };
  if (!String(note || '').trim()) return { valid: false, reason: 'fulfillment_note_required' };
  const changed = transitionRequest(request, 'Fulfilled', { actorId, now });
  return changed.valid ? { valid: true, request: changed.request, fulfillment: { note: String(note).trim(), reference: String(reference || '').trim(), actorId, createdAt: now } } : changed;
}

function cancelRequest(request, actorId, reason, now = new Date().toISOString()) {
  if (!request || isTerminalState(request.status)) return { valid: false, reason: 'request_not_cancellable' };
  const changed = transitionRequest(request, 'Cancelled', { actorId, now });
  return changed.valid ? { valid: true, request: changed.request, reason: String(reason || '').trim() } : changed;
}

function reopenRequest(request, actorId, reason, now = new Date().toISOString()) {
  if (!request || request.status !== 'Fulfilled' || request.reopenedAt) return { valid: false, reason: 'request_not_reopenable' };
  if (!String(reason || '').trim()) return { valid: false, reason: 'reopen_reason_required' };
  const changed = transitionRequest(request, 'In Progress', { actorId, now });
  return changed.valid ? { valid: true, request: { ...changed.request, reopenedAt: now, reopenReason: String(reason).trim() } } : changed;
}

function calculateApprovalProgress(approvals) {
  const all = approvals || [];
  const decided = all.filter((item) => item.decision !== 'Pending').length;
  const approved = all.filter((item) => item.decision === 'Approved').length;
  const rejected = all.filter((item) => item.decision === 'Rejected').length;
  return { total: all.length, decided, approved, rejected, pending: all.length - decided, percentage: all.length ? Math.round((decided / all.length) * 100) : 100 };
}

function isReadyToFulfill(request, approvals) {
  return Boolean(request && request.status === 'Approved' && nextApprovalStep(approvals).complete && !nextApprovalStep(approvals).rejected);
}

module.exports = {
  approvalPlan, nextApprovalStep, recordApprovalDecision, deriveStatusAfterApproval,
  submitRequest, decideRequestApproval, beginFulfillment, pauseFulfillment,
  resumeFulfillment, completeFulfillment, cancelRequest, reopenRequest,
  calculateApprovalProgress, isReadyToFulfill
};
