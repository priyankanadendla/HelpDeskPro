'use strict';

const db = require('../database');

db.exec(`
  CREATE TABLE IF NOT EXISTS service_catalog_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    default_priority TEXT NOT NULL DEFAULT 'Medium',
    estimated_cost REAL NOT NULL DEFAULT 0,
    target_hours INTEGER NOT NULL DEFAULT 24,
    audience TEXT NOT NULL DEFAULT 'All',
    requires_approval INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    tags_json TEXT NOT NULL DEFAULT '[]',
    created_by INTEGER NOT NULL,
    updated_by INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(created_by) REFERENCES users(id),
    FOREIGN KEY(updated_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS service_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    catalog_item_id INTEGER NOT NULL,
    requester_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'Medium',
    status TEXT NOT NULL DEFAULT 'Draft',
    assigned_to INTEGER,
    estimated_cost REAL NOT NULL DEFAULT 0,
    actual_cost REAL,
    target_at TEXT,
    completed_at TEXT,
    reopened_at TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(catalog_item_id) REFERENCES service_catalog_items(id),
    FOREIGN KEY(requester_id) REFERENCES users(id),
    FOREIGN KEY(assigned_to) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS service_request_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    field_key TEXT NOT NULL,
    answer_json TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(request_id, field_key),
    FOREIGN KEY(request_id) REFERENCES service_requests(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS service_request_approvals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    sequence INTEGER NOT NULL,
    approver_role TEXT NOT NULL,
    approver_id INTEGER,
    label TEXT NOT NULL,
    required INTEGER NOT NULL DEFAULT 1,
    decision TEXT NOT NULL DEFAULT 'Pending',
    decided_by INTEGER,
    decided_at TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(request_id, sequence),
    FOREIGN KEY(request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
    FOREIGN KEY(approver_id) REFERENCES users(id),
    FOREIGN KEY(decided_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS service_request_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    actor_id INTEGER NOT NULL,
    event_type TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
    FOREIGN KEY(actor_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS service_request_comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id INTEGER NOT NULL,
    author_id INTEGER NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'public',
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(request_id) REFERENCES service_requests(id) ON DELETE CASCADE,
    FOREIGN KEY(author_id) REFERENCES users(id)
  );

  CREATE INDEX IF NOT EXISTS idx_service_catalog_active_category
    ON service_catalog_items(active, category, title);
  CREATE INDEX IF NOT EXISTS idx_service_requests_requester_created
    ON service_requests(requester_id, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_service_requests_status_updated
    ON service_requests(status, updated_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_service_requests_assignee_status
    ON service_requests(assigned_to, status, updated_at DESC);
  CREATE INDEX IF NOT EXISTS idx_service_approvals_request_sequence
    ON service_request_approvals(request_id, sequence);
  CREATE INDEX IF NOT EXISTS idx_service_events_request_created
    ON service_request_events(request_id, created_at DESC, id DESC);
  CREATE INDEX IF NOT EXISTS idx_service_comments_request_created
    ON service_request_comments(request_id, created_at, id);
`);

function parseJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed === undefined || parsed === null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function mapCatalog(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    defaultPriority: row.default_priority,
    estimatedCost: row.estimated_cost,
    targetHours: row.target_hours,
    audience: row.audience,
    requiresApproval: Boolean(row.requires_approval),
    active: Boolean(row.active),
    tags: parseJson(row.tags_json, []),
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    catalogItemId: row.catalog_item_id,
    catalogTitle: row.catalog_title,
    requesterId: row.requester_id,
    requesterName: row.requester_name,
    title: row.title,
    description: row.description,
    category: row.category,
    priority: row.priority,
    status: row.status,
    assignedTo: row.assigned_to,
    assignedName: row.assigned_name,
    estimatedCost: row.estimated_cost,
    actualCost: row.actual_cost,
    targetAt: row.target_at,
    completedAt: row.completed_at,
    reopenedAt: row.reopened_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapApproval(row) {
  return {
    id: row.id,
    requestId: row.request_id,
    sequence: row.sequence,
    approverRole: row.approver_role,
    approverId: row.approver_id,
    label: row.label,
    required: Boolean(row.required),
    decision: row.decision,
    decidedBy: row.decided_by,
    decidedAt: row.decided_at,
    note: row.note,
    createdAt: row.created_at
  };
}

function getCatalogItem(id) {
  return mapCatalog(db.prepare('SELECT * FROM service_catalog_items WHERE id = ?').get(id));
}

function listApprovals(requestId) {
  return db.prepare('SELECT * FROM service_request_approvals WHERE request_id = ? ORDER BY sequence ASC').all(requestId).map(mapApproval);
}

function getRequest(id) {
  const row = db.prepare(`
    SELECT r.*, c.title AS catalog_title, requester.name AS requester_name,
      assignee.name AS assigned_name
    FROM service_requests r
    JOIN service_catalog_items c ON c.id = r.catalog_item_id
    JOIN users requester ON requester.id = r.requester_id
    LEFT JOIN users assignee ON assignee.id = r.assigned_to
    WHERE r.id = ?
  `).get(id);
  if (!row) return null;
  const request = mapRequest(row);
  request.answers = Object.fromEntries(db.prepare('SELECT field_key, answer_json FROM service_request_answers WHERE request_id = ?').all(id).map((item) => [item.field_key, parseJson(item.answer_json, null)]));
  request.approvals = listApprovals(id);
  return request;
}

function insertEvent(requestId, actorId, type, oldValue = '', newValue = '', note = '') {
  return db.prepare(`
    INSERT INTO service_request_events(request_id, actor_id, event_type, old_value, new_value, note)
    VALUES(?, ?, ?, ?, ?, ?)
  `).run(requestId, actorId, type, String(oldValue ?? ''), String(newValue ?? ''), String(note ?? ''));
}

function listEvents(requestId) {
  return db.prepare(`
    SELECT e.*, u.name AS actor_name
    FROM service_request_events e JOIN users u ON u.id = e.actor_id
    WHERE e.request_id = ? ORDER BY e.created_at DESC, e.id DESC
  `).all(requestId);
}

function listComments(requestId, includeInternal = false) {
  const condition = includeInternal ? '' : "AND c.visibility = 'public'";
  return db.prepare(`
    SELECT c.id, c.request_id, c.author_id, c.visibility, c.body, c.created_at, u.name AS author_name
    FROM service_request_comments c JOIN users u ON u.id = c.author_id
    WHERE c.request_id = ? ${condition}
    ORDER BY c.created_at ASC, c.id ASC
  `).all(requestId);
}

function saveAnswers(requestId, answers) {
  const upsert = db.prepare(`
    INSERT INTO service_request_answers(request_id, field_key, answer_json)
    VALUES(?, ?, ?)
    ON CONFLICT(request_id, field_key) DO UPDATE SET answer_json = excluded.answer_json
  `);
  for (const [key, value] of Object.entries(answers || {})) upsert.run(requestId, key, JSON.stringify(value));
}

function insertApprovals(requestId, approvals) {
  const insert = db.prepare(`
    INSERT INTO service_request_approvals(request_id, sequence, approver_role, approver_id, label, required, decision)
    VALUES(?, ?, ?, ?, ?, ?, ?)
  `);
  for (const item of approvals || []) {
    insert.run(requestId, item.sequence, item.role, item.approverId, item.label, item.required ? 1 : 0, item.decision || 'Pending');
  }
}

function listRequests({ where = '', params = [], orderBy = 'r.created_at DESC, r.id DESC', limit = 20, offset = 0 } = {}) {
  const rows = db.prepare(`
    SELECT r.*, c.title AS catalog_title, requester.name AS requester_name,
      assignee.name AS assigned_name
    FROM service_requests r
    JOIN service_catalog_items c ON c.id = r.catalog_item_id
    JOIN users requester ON requester.id = r.requester_id
    LEFT JOIN users assignee ON assignee.id = r.assigned_to
    ${where}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset);
  return rows.map(mapRequest);
}

function countRequests(where = '', params = []) {
  return db.prepare(`SELECT COUNT(*) AS count FROM service_requests r ${where}`).get(...params).count;
}

function listAllRequestsForAnalytics(where = '', params = []) {
  return db.prepare(`
    SELECT r.*, c.title AS catalog_title, u.name AS requester_name
    FROM service_requests r
    JOIN service_catalog_items c ON c.id = r.catalog_item_id
    JOIN users u ON u.id = r.requester_id
    ${where}
    ORDER BY r.created_at DESC, r.id DESC
  `).all(...params).map(mapRequest);
}

module.exports = {
  db, parseJson, mapCatalog, mapRequest, mapApproval, getCatalogItem,
  listApprovals, getRequest, insertEvent, listEvents, listComments,
  saveAnswers, insertApprovals, listRequests, countRequests,
  listAllRequestsForAnalytics
};
