const router = require('express').Router();
const db = require('../database');
const { auth, admin, support } = require('../middleware');
const { parseTicketId, requireTicketAccess } = require('../ticketAccess');
const { parsePagination, paginationMetadata } = require('../pagination');
const { calculateDueAt } = require('../sla');
const { createNotification } = require('../notifications');
const { canManageComment } = require('../commentPolicy');
const { resolveUpdatedDueAt } = require('../ticketSla');
const { canTransitionStatus } = require('../ticketWorkflow');
const {
  validateTicketInput,
  validateTicketUpdate
} = require('../ticketValidation');

router.post('/tickets', auth, (req, res) => {
  const validation = validateTicketInput(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      error: 'Please correct the ticket fields.',
      details: validation.errors
    });
  }

  const { title, description, category, priority } = validation.value;
  const result = db.prepare(
    'INSERT INTO tickets(user_id, title, description, category, priority, due_at) VALUES(?, ?, ?, ?, ?, ?)'
  ).run(req.user.id, title, description, category, priority, calculateDueAt(priority));
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(ticket);
});

router.get('/tickets/mine', auth, (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const total = db.prepare('SELECT COUNT(*) AS count FROM tickets WHERE user_id = ?').get(req.user.id).count;
  const items = db.prepare(
    'SELECT * FROM tickets WHERE user_id = ? ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?'
  ).all(req.user.id, limit, offset);
  return res.json({ items, pagination: paginationMetadata(total, page, limit) });
});


router.patch('/tickets/bulk', auth, support, (req, res) => {
  const { validateBulkTicketUpdate } = require('../bulkTicketValidation');
  const validation = validateBulkTicketUpdate(req.body);
  if (!validation.valid) return res.status(400).json({ error: 'Invalid bulk ticket update.', details: validation.errors });
  const { ids, update } = validation.value;
  if (Object.hasOwn(update, 'assigned_to') && update.assigned_to) {
    const assignee = db.prepare("SELECT id FROM users WHERE email = ? AND role IN ('agent', 'admin')").get(update.assigned_to);
    if (!assignee) return res.status(400).json({ error: 'Assignee must be an active support team member email.' });
  }
  const tickets = ids.map((id) => db.prepare('SELECT * FROM tickets WHERE id = ?').get(id));
  if (tickets.some((ticket) => !ticket)) return res.status(404).json({ error: 'One or more tickets were not found; no changes were applied.' });
  for (const ticket of tickets) {
    if (update.status && !canTransitionStatus(ticket.status, update.status)) {
      return res.status(409).json({ error: `Ticket #${ticket.id} cannot transition from ${ticket.status} to ${update.status}; no changes were applied.` });
    }
  }
  const apply = db.transaction(() => {
    for (const ticket of tickets) {
      const next = { ...ticket, ...update };
      const dueAt = resolveUpdatedDueAt(ticket, next.priority);
      db.prepare('UPDATE tickets SET status = ?, priority = ?, assigned_to = ?, due_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(next.status, next.priority, next.assigned_to, dueAt, ticket.id);
      for (const field of ['status', 'priority', 'assigned_to']) {
        if (next[field] !== ticket[field]) {
          db.prepare('INSERT INTO ticket_events(ticket_id, actor_id, event_type, old_value, new_value) VALUES(?, ?, ?, ?, ?)')
            .run(ticket.id, req.user.id, field, String(ticket[field] ?? ''), String(next[field] ?? ''));
        }
      }
    }
  });
  apply();
  return res.json({ updated: tickets.length, ids });
});

router.get('/tickets/search', auth, (req, res) => {
  const { parseTicketSearch } = require('../ticketSearch');
  const parsed = parseTicketSearch(req.query, req.user.role);
  if (!parsed.valid) return res.status(400).json({ error: 'Invalid ticket filters.', details: parsed.errors });
  const { q, status, priority, category, assignedTo } = parsed.filters;
  const supportUser = ['admin', 'agent'].includes(req.user.role);
  const conditions = [];
  const params = [];
  if (!supportUser) { conditions.push('t.user_id = ?'); params.push(req.user.id); }
  if (q) { conditions.push("(t.title LIKE ? ESCAPE '\\' OR t.description LIKE ? ESCAPE '\\')"); params.push(`%${q}%`, `%${q}%`); }
  if (status) { conditions.push('t.status = ?'); params.push(status); }
  if (priority) { conditions.push('t.priority = ?'); params.push(priority); }
  if (category) { conditions.push('t.category = ?'); params.push(category); }
  if (assignedTo) { conditions.push('t.assigned_to = ?'); params.push(assignedTo); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = db.prepare(`SELECT COUNT(*) AS count FROM tickets t ${where}`).get(...params).count;
  const { page, limit, offset } = parsed.pagination;
  const items = db.prepare(`SELECT t.* ${supportUser ? ', u.name AS requester, u.email' : ''} FROM tickets t ${supportUser ? 'JOIN users u ON u.id = t.user_id' : ''} ${where} ORDER BY t.updated_at DESC, t.id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return res.json({ items, pagination: paginationMetadata(total, page, limit) });
});

router.get('/tickets', auth, support, (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const total = db.prepare('SELECT COUNT(*) AS count FROM tickets').get().count;
  const overdue = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE due_at IS NOT NULL AND julianday(due_at) < julianday('now') AND status NOT IN ('Resolved', 'Closed')").get().count;
  const items = db.prepare(
    'SELECT t.*, u.name AS requester, u.email FROM tickets t JOIN users u ON u.id = t.user_id ORDER BY t.updated_at DESC, t.id DESC LIMIT ? OFFSET ?'
  ).all(limit, offset);
  return res.json({ items, pagination: paginationMetadata(total, page, limit) });
});

router.patch('/tickets/:id', auth, support, (req, res) => {
  const id = parseTicketId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Ticket ID must be a positive integer.' });

  const validation = validateTicketUpdate(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      error: 'Please correct the ticket update.',
      details: validation.errors
    });
  }

  const existing = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Ticket not found.' });

  if (Object.hasOwn(validation.value, 'assigned_to') && validation.value.assigned_to) {
    const assignee = db.prepare("SELECT id FROM users WHERE email = ? AND role IN ('agent', 'admin')").get(validation.value.assigned_to);
    if (!assignee) return res.status(400).json({ error: 'Assignee must be an active support team member email.' });
  }

  if (validation.value.status && !canTransitionStatus(existing.status, validation.value.status)) {
    return res.status(409).json({ error: `Cannot move a ticket from ${existing.status} to ${validation.value.status}.` });
  }

  const next = { ...existing, ...validation.value };
  const dueAt = resolveUpdatedDueAt(existing, next.priority);
  const changes = ['status', 'priority', 'assigned_to']
    .filter((field) => next[field] !== existing[field])
    .map((field) => ({ field, previous: existing[field], current: next[field] }));

  const saveChanges = db.transaction(() => {
    db.prepare(
      'UPDATE tickets SET status = ?, priority = ?, assigned_to = ?, due_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(next.status, next.priority, next.assigned_to, dueAt, id);

    const insertEvent = db.prepare(
      'INSERT INTO ticket_events(ticket_id, actor_id, event_type, old_value, new_value) VALUES(?, ?, ?, ?, ?)'
    );
    for (const change of changes) {
      insertEvent.run(id, req.user.id, change.field, String(change.previous ?? ''), String(change.current ?? ''));
    }
  });
  saveChanges();

  if (changes.length && req.user.id !== existing.user_id) {
    createNotification(existing.user_id, id, 'ticket_update', `Ticket #${id} was updated by the support team.`);
  }
  return res.json(db.prepare('SELECT * FROM tickets WHERE id = ?').get(id));
});

router.get('/tickets/:id', auth, requireTicketAccess, (req, res) => {
  return res.json(req.ticket);
});

router.post('/tickets/:id/comments', auth, requireTicketAccess, (req, res) => {
  const id = req.ticket.id;

  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (!body || body.length > 3000) {
    return res.status(400).json({ error: 'Comment must contain between 1 and 3000 characters.' });
  }

  const result = db.prepare(
    'INSERT INTO comments(ticket_id, user_id, body) VALUES(?, ?, ?)'
  ).run(id, req.user.id, body);
  const comment = db.prepare(
    'SELECT c.*, u.name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?'
  ).get(result.lastInsertRowid);
  if (req.user.id !== req.ticket.user_id) {
    createNotification(req.ticket.user_id, id, 'comment', `A support team member commented on ticket #${id}.`);
  } else {
    const agents = db.prepare("SELECT id FROM users WHERE role IN ('agent', 'admin') AND id != ?").all(req.user.id);
    for (const agent of agents) createNotification(agent.id, id, 'comment', `A requester commented on ticket #${id}.`);
  }
  return res.status(201).json(comment);
});

router.get('/tickets/:id/events', auth, requireTicketAccess, (req, res) => {
  const events = db.prepare(
    'SELECT e.*, u.name AS actor_name FROM ticket_events e JOIN users u ON u.id = e.actor_id WHERE e.ticket_id = ? ORDER BY e.created_at DESC, e.id DESC'
  ).all(req.ticket.id);
  return res.json(events);
});

router.get('/tickets/:id/comments', auth, requireTicketAccess, (req, res) => {
  const id = req.ticket.id;

  const comments = db.prepare(
    'SELECT c.*, u.name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.ticket_id = ? ORDER BY c.created_at, c.id'
  ).all(id);
  return res.json(comments);
});

router.get('/notifications', auth, (req, res) => {
  const items = db.prepare('SELECT id, ticket_id, type, message, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50').all(req.user.id);
  return res.json({ items, unread: items.filter((item) => !item.read_at).length });
});

router.patch('/notifications/:id/read', auth, (req, res) => {
  const id = parseTicketId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Notification ID must be a positive integer.' });
  const result = db.prepare('UPDATE notifications SET read_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (!result.changes) return res.status(404).json({ error: 'Notification not found.' });
  return res.json({ success: true });
});

router.patch('/tickets/:id/comments/:commentId', auth, requireTicketAccess, (req, res) => {
  const commentId = parseTicketId(req.params.commentId);
  if (!commentId) return res.status(400).json({ error: 'Comment ID must be a positive integer.' });
  const comment = db.prepare('SELECT * FROM comments WHERE id = ? AND ticket_id = ?').get(commentId, req.ticket.id);
  if (!comment) return res.status(404).json({ error: 'Comment not found.' });
  if (!canManageComment(req.user, comment)) return res.status(403).json({ error: 'You cannot edit this comment.' });
  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (!body || body.length > 3000) return res.status(400).json({ error: 'Comment must contain between 1 and 3000 characters.' });
  db.prepare('UPDATE comments SET body = ? WHERE id = ?').run(body, commentId);
  return res.json(db.prepare('SELECT c.*, u.name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?').get(commentId));
});

router.delete('/tickets/:id/comments/:commentId', auth, requireTicketAccess, (req, res) => {
  const commentId = parseTicketId(req.params.commentId);
  if (!commentId) return res.status(400).json({ error: 'Comment ID must be a positive integer.' });
  const comment = db.prepare('SELECT * FROM comments WHERE id = ? AND ticket_id = ?').get(commentId, req.ticket.id);
  if (!comment) return res.status(404).json({ error: 'Comment not found.' });
  if (!canManageComment(req.user, comment)) return res.status(403).json({ error: 'You cannot delete this comment.' });
  db.prepare('DELETE FROM comments WHERE id = ?').run(commentId);
  return res.json({ success: true });
});

router.get('/knowledge/articles', auth, (req, res) => {
  const { searchArticles } = require('../knowledgeBase');
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  if (q.length > 100 || category.length > 40) return res.status(400).json({ error: 'Knowledge search filters are too long.' });
  return res.json({ items: searchArticles({ q, category }) });
});

router.get('/support/canned-responses', auth, support, (req, res) => {
  const { listCannedResponses } = require('../cannedResponses');
  return res.json({ items: listCannedResponses(req.query.category) });
});

router.get('/support/agents', auth, support, (req, res) => {
  const agents = db.prepare("SELECT id, name, email, role FROM users WHERE role IN ('agent', 'admin') ORDER BY name").all();
  return res.json(agents);
});

router.get('/admin/users', auth, admin, (req, res) => {
  const { parseUserQuery } = require('../userQuery');
  const parsed = parseUserQuery(req.query);
  if (!parsed.valid) return res.status(400).json({ error: 'Invalid user search.', details: parsed.errors });
  const { page, limit, offset } = parsePagination(req.query);
  const where = parsed.search ? 'WHERE name LIKE ? OR email LIKE ?' : '';
  const params = parsed.search ? [`%${parsed.search}%`, `%${parsed.search}%`] : [];
  const total = db.prepare(`SELECT COUNT(*) AS count FROM users ${where}`).get(...params).count;
  const users = db.prepare(`SELECT id, name, email, role, created_at FROM users ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return res.json({ items: users, pagination: paginationMetadata(total, page, limit) });
});

router.patch('/admin/users/:id/role', auth, admin, (req, res) => {
  const id = parseTicketId(req.params.id);
  if (!id) return res.status(400).json({ error: 'User ID must be a positive integer.' });
  const role = req.body.role;
  if (!['user', 'agent'].includes(role)) {
    return res.status(400).json({ error: 'Role must be user or agent.' });
  }
  const target = db.prepare('SELECT id, role FROM users WHERE id = ?').get(id);
  if (!target || target.role === 'admin') return res.status(404).json({ error: 'User not found or protected administrator account.' });
  const changeRole = db.transaction(() => {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
    db.prepare('INSERT INTO admin_audit_events(actor_id, target_user_id, action, old_value, new_value) VALUES(?, ?, ?, ?, ?)')
      .run(req.user.id, id, 'user_role_changed', target.role, role);
  });
  changeRole();
  return res.json(db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(id));
});

router.get('/admin/audit', auth, admin, (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const total = db.prepare('SELECT COUNT(*) AS count FROM admin_audit_events').get().count;
  const items = db.prepare('SELECT e.*, a.name AS actor_name, t.name AS target_name, t.email AS target_email FROM admin_audit_events e JOIN users a ON a.id = e.actor_id JOIN users t ON t.id = e.target_user_id ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?').all(limit, offset);
  return res.json({ items, pagination: paginationMetadata(total, page, limit) });
});

router.get('/admin/export/tickets.csv', auth, support, (req, res) => {
  const { toCsv } = require('../csvExport');
  const rows = db.prepare(
    'SELECT t.id, t.title, t.category, t.priority, t.status, t.assigned_to, t.created_at, t.updated_at, u.name AS requester, u.email AS requester_email FROM tickets t JOIN users u ON u.id = t.user_id ORDER BY t.created_at DESC, t.id DESC'
  ).all();
  const csv = toCsv(rows, ['id', 'title', 'category', 'priority', 'status', 'assigned_to', 'requester', 'requester_email', 'created_at', 'updated_at']);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="helpdesk-tickets.csv"');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(csv);
});

router.get('/admin/analytics', auth, support, (req, res) => {
  const byCategory = db.prepare(
    'SELECT category AS label, COUNT(*) AS count FROM tickets GROUP BY category ORDER BY count DESC, label ASC'
  ).all();
  const byPriority = db.prepare(
    'SELECT priority AS label, COUNT(*) AS count FROM tickets GROUP BY priority ORDER BY count DESC, label ASC'
  ).all();
  const recentActivity = db.prepare(
    "SELECT date(created_at) AS day, COUNT(*) AS count FROM tickets WHERE created_at >= datetime('now', '-13 days') GROUP BY date(created_at) ORDER BY day ASC"
  ).all();
  return res.json({ byCategory, byPriority, recentActivity });
});

router.get('/admin/summary', auth, support, (req, res) => {
  const overdue = db.prepare("SELECT COUNT(*) AS count FROM tickets WHERE due_at IS NOT NULL AND julianday(due_at) < julianday('now') AND status NOT IN ('Resolved', 'Closed')").get().count;
  const total = db.prepare('SELECT COUNT(*) AS count FROM tickets').get().count;
  const counts = db.prepare(
    'SELECT status, COUNT(*) AS count FROM tickets GROUP BY status'
  ).all();
  const byStatus = Object.fromEntries(counts.map((row) => [row.status, row.count]));
  return res.json({
    total,
    open: byStatus.Open || 0,
    inProgress: byStatus['In Progress'] || 0,
    resolved: byStatus.Resolved || 0,
    overdue
  });
});


router.get('/support/triage', auth, support, (req, res) => {
  const { rankTickets } = require('../ticketTriage');
  const limitValue = Number.parseInt(req.query.limit, 10);
  const limit = Number.isInteger(limitValue) ? Math.min(Math.max(limitValue, 1), 100) : 50;
  const tickets = db.prepare(`
    SELECT t.id, t.title, t.description, t.category, t.priority, t.status,
           t.assigned_to, t.created_at, t.updated_at, t.due_at,
           u.name AS requester
    FROM tickets t JOIN users u ON u.id = t.user_id
    WHERE t.status NOT IN ('Resolved', 'Closed')
    ORDER BY t.updated_at ASC, t.id ASC
    LIMIT 500
  `).all();
  return res.json({ items: rankTickets(tickets).slice(0, limit) });
});

module.exports = router;
