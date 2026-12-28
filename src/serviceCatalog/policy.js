'use strict';

const { isTerminalState, canRequesterCancel, canAgentFulfill } = require('./domain');

function roleOf(user) {
  return user && typeof user.role === 'string' ? user.role.toLowerCase() : 'anonymous';
}

function isSupport(user) {
  return ['admin', 'agent'].includes(roleOf(user));
}

function isAdmin(user) {
  return roleOf(user) === 'admin';
}

function sameUser(left, right) {
  return Number(left) > 0 && Number(left) === Number(right);
}

function canViewCatalog(user, item) {
  if (!item || item.active === false) return isSupport(user);
  const role = roleOf(user);
  if (role === 'anonymous') return false;
  if (item.audience === 'All') return true;
  if (item.audience === 'Employees') return ['user', 'agent', 'admin'].includes(role);
  if (item.audience === 'Managers') return ['manager', 'admin'].includes(role);
  if (item.audience === 'Support') return isSupport(user);
  return false;
}

function canManageCatalog(user) {
  return isAdmin(user);
}

function canSubmitRequest(user, item) {
  return Boolean(user && user.id && canViewCatalog(user, item) && item.active !== false);
}

function canViewRequest(user, request) {
  if (!user || !request) return false;
  return isSupport(user) || sameUser(user.id, request.requesterId);
}

function canEditDraft(user, request) {
  return Boolean(request && request.status === 'Draft' && sameUser(user && user.id, request.requesterId));
}

function canCancelRequest(user, request) {
  if (!user || !request || isTerminalState(request.status)) return false;
  if (isAdmin(user)) return true;
  if (sameUser(user.id, request.requesterId)) return canRequesterCancel(request);
  return roleOf(user) === 'agent' && ['Submitted', 'Awaiting Approval', 'Approved', 'In Progress', 'Waiting for Requester'].includes(request.status);
}

function canApprove(user, approval) {
  if (!user || !approval || approval.decision !== 'Pending') return false;
  if (isAdmin(user)) return true;
  if (approval.approverId) return sameUser(user.id, approval.approverId);
  if (approval.approverRole === 'admin') return false;
  if (approval.approverRole === 'agent') return roleOf(user) === 'agent';
  if (approval.approverRole === 'manager') return roleOf(user) === 'manager';
  return false;
}

function canFulfill(user, request) {
  return isSupport(user) && canAgentFulfill(request);
}

function canReopen(user, request) {
  return isSupport(user) && request && request.status === 'Fulfilled' && !request.reopenedAt;
}

function canSeeCost(user, request) {
  return isSupport(user) || sameUser(user && user.id, request && request.requesterId);
}

function canSeeInternalNote(user) {
  return isSupport(user);
}

function assertPermission(allowed, message = 'You do not have permission to perform this action.') {
  if (!allowed) {
    const error = new Error(message);
    error.status = 403;
    throw error;
  }
}

function requestVisibilitySql(user, alias = 'r') {
  if (isSupport(user)) return { sql: '1 = 1', params: [] };
  return { sql: alias + '.requester_id = ?', params: [Number(user.id)] };
}

function catalogVisibilitySql(user, alias = 'c') {
  if (isSupport(user)) return { sql: '(' + alias + '.active = 1 OR ? = 1)', params: [1] };
  const role = roleOf(user);
  if (role === 'manager') return { sql: alias + '.audience IN (?, ?)', params: ['All', 'Managers'] };
  if (role === 'user') return { sql: alias + '.audience IN (?, ?)', params: ['All', 'Employees'] };
  return { sql: alias + '.audience = ?', params: ['All'] };
}

function canComment(user, request, visibility = 'public') {
  if (!canViewRequest(user, request)) return false;
  if (visibility === 'internal') return isSupport(user);
  return true;
}

function canAssign(user) {
  return isSupport(user);
}

function canExport(user) {
  return isSupport(user);
}

function canReadAnalytics(user) {
  return isSupport(user);
}

function canDeleteCatalogItem(user, item, activeRequestCount = 0) {
  if (!isAdmin(user) || !item) return false;
  return Number(activeRequestCount) === 0;
}

function canEditCatalogItem(user) {
  return isAdmin(user);
}

function canManageApprovals(user) {
  return isAdmin(user);
}

function canManageRequestTags(user, request) {
  return isSupport(user) || sameUser(user && user.id, request && request.requesterId) && request.status === 'Draft';
}

module.exports = {
  roleOf, isSupport, isAdmin, sameUser, canViewCatalog, canManageCatalog,
  canSubmitRequest, canViewRequest, canEditDraft, canCancelRequest, canApprove,
  canFulfill, canReopen, canSeeCost, canSeeInternalNote, assertPermission,
  requestVisibilitySql, catalogVisibilitySql, canComment, canAssign, canExport,
  canReadAnalytics, canDeleteCatalogItem, canEditCatalogItem, canManageApprovals,
  canManageRequestTags
};
