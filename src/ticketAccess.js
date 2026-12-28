const db = require('./database');
const { support } = require('./middleware');

function parseTicketId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function requireTicketAccess(req, res, next) {
  const ticketId = parseTicketId(req.params.id);
  if (!ticketId) {
    return res.status(400).json({ error: 'Ticket ID must be a positive integer.' });
  }

  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(ticketId);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

  if (!['admin', 'agent'].includes(req.user.role) && ticket.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Not allowed.' });
  }

  req.ticket = ticket;
  return next();
}

module.exports = { parseTicketId, requireTicketAccess };
