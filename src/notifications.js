const db = require('./database');
function createNotification(userId, ticketId, type, message) {
  if (!Number.isSafeInteger(Number(userId)) || Number(userId) < 1) return null;
  const result = db.prepare('INSERT INTO notifications(user_id, ticket_id, type, message) VALUES(?, ?, ?, ?)').run(Number(userId), ticketId || null, type, String(message).slice(0, 240));
  return result.lastInsertRowid;
}
module.exports = { createNotification };
