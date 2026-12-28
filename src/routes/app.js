const router = require('express').Router();
const db = require('../database');
const { auth, admin } = require('../middleware');
const {
  validateTicketInput,
  validateTicketUpdate
} = require('../ticketValidation');

function parseTicketId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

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
    'INSERT INTO tickets(user_id, title, description, category, priority) VALUES(?, ?, ?, ?, ?)'
  ).run(req.user.id, title, description, category, priority);
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(result.lastInsertRowid);
  return res.status(201).json(ticket);
});

router.get('/tickets/mine', auth, (req, res) => {
  const tickets = db.prepare(
    'SELECT * FROM tickets WHERE user_id = ? ORDER BY updated_at DESC'
  ).all(req.user.id);
  return res.json(tickets);
});

router.get('/tickets', auth, admin, (req, res) => {
  const tickets = db.prepare(
    'SELECT t.*, u.name AS requester, u.email FROM tickets t JOIN users u ON u.id = t.user_id ORDER BY t.updated_at DESC'
  ).all();
  return res.json(tickets);
});

router.patch('/tickets/:id', auth, admin, (req, res) => {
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

  const next = { ...existing, ...validation.value };
  db.prepare(
    'UPDATE tickets SET status = ?, priority = ?, assigned_to = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(next.status, next.priority, next.assigned_to, id);

  return res.json(db.prepare('SELECT * FROM tickets WHERE id = ?').get(id));
});

router.post('/tickets/:id/comments', auth, (req, res) => {
  const id = parseTicketId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Ticket ID must be a positive integer.' });

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  if (req.user.role !== 'admin' && ticket.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Not allowed.' });
  }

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
  return res.status(201).json(comment);
});

router.get('/tickets/:id/comments', auth, (req, res) => {
  const id = parseTicketId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Ticket ID must be a positive integer.' });

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  if (req.user.role !== 'admin' && ticket.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Not allowed.' });
  }

  const comments = db.prepare(
    'SELECT c.*, u.name FROM comments c JOIN users u ON u.id = c.user_id WHERE c.ticket_id = ? ORDER BY c.created_at, c.id'
  ).all(id);
  return res.json(comments);
});

router.get('/admin/summary', auth, admin, (req, res) => {
  const total = db.prepare('SELECT COUNT(*) AS count FROM tickets').get().count;
  const counts = db.prepare(
    'SELECT status, COUNT(*) AS count FROM tickets GROUP BY status'
  ).all();
  const byStatus = Object.fromEntries(counts.map((row) => [row.status, row.count]));
  return res.json({
    total,
    open: byStatus.Open || 0,
    inProgress: byStatus['In Progress'] || 0,
    resolved: byStatus.Resolved || 0
  });
});

module.exports = router;
