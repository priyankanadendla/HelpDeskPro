const router = require('express').Router();
const db = require('../database');
const { auth } = require('../middleware');
db.exec(`CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id INTEGER PRIMARY KEY,
  ticket_updates INTEGER NOT NULL DEFAULT 1 CHECK(ticket_updates IN (0,1)),
  comments INTEGER NOT NULL DEFAULT 1 CHECK(comments IN (0,1)),
  product_updates INTEGER NOT NULL DEFAULT 0 CHECK(product_updates IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
)`);
const FIELDS = ['ticket_updates', 'comments', 'product_updates'];
function normalizePreferences(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const entries = Object.entries(body);
  if (!entries.length || entries.some(([key, value]) => !FIELDS.includes(key) || typeof value !== 'boolean')) return null;
  return Object.fromEntries(entries.map(([key, value]) => [key, value ? 1 : 0]));
}
router.get('/notifications/preferences', auth, (req, res) => {
  const row = db.prepare('SELECT ticket_updates, comments, product_updates FROM notification_preferences WHERE user_id=?').get(req.user.id);
  return res.json(row || { ticket_updates: 1, comments: 1, product_updates: 0 });
});
router.patch('/notifications/preferences', auth, (req, res) => {
  const value = normalizePreferences(req.body);
  if (!value) return res.status(400).json({ error: 'Provide one or more supported boolean preference fields.' });
  const current = db.prepare('SELECT * FROM notification_preferences WHERE user_id=?').get(req.user.id) || { ticket_updates: 1, comments: 1, product_updates: 0 };
  const next = { ...current, ...value };
  db.prepare(`INSERT INTO notification_preferences(user_id,ticket_updates,comments,product_updates) VALUES(?,?,?,?)
    ON CONFLICT(user_id) DO UPDATE SET ticket_updates=excluded.ticket_updates, comments=excluded.comments, product_updates=excluded.product_updates, updated_at=CURRENT_TIMESTAMP`)
    .run(req.user.id, next.ticket_updates, next.comments, next.product_updates);
  return res.json({ ticket_updates: next.ticket_updates, comments: next.comments, product_updates: next.product_updates });
});
module.exports = router;
module.exports.normalizePreferences = normalizePreferences;
