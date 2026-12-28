const router = require('express').Router();
const db = require('../database');
const { auth } = require('../middleware');
const { ARTICLES } = require('../knowledgeBase');
db.exec(`CREATE TABLE IF NOT EXISTS article_feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  helpful INTEGER NOT NULL CHECK(helpful IN (0,1)),
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(article_id, user_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
)`);
function normalizeFeedback(body) {
  if (!body || typeof body.helpful !== 'boolean') return null;
  const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
  if (comment.length > 500) return null;
  return { helpful: body.helpful ? 1 : 0, comment };
}
router.post('/knowledge/articles/:articleId/feedback', auth, (req, res) => {
  const article = ARTICLES.find((item) => item.id === req.params.articleId);
  const value = normalizeFeedback(req.body);
  if (!article) return res.status(404).json({ error: 'Article not found.' });
  if (!value) return res.status(400).json({ error: 'Provide helpful as a boolean and a comment up to 500 characters.' });
  db.prepare(`INSERT INTO article_feedback(article_id,user_id,helpful,comment) VALUES(?,?,?,?)
    ON CONFLICT(article_id,user_id) DO UPDATE SET helpful=excluded.helpful, comment=excluded.comment, created_at=CURRENT_TIMESTAMP`)
    .run(article.id, req.user.id, value.helpful, value.comment);
  return res.status(200).json({ saved: true });
});
module.exports = router;
module.exports.normalizeFeedback = normalizeFeedback;
