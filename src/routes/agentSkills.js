const router = require('express').Router();
const db = require('../database');
const { auth, support } = require('../middleware');
const { normalizeSkills, rankAgents } = require('../agentSkillRouting');

db.exec(`
  CREATE TABLE IF NOT EXISTS agent_skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    skill TEXT NOT NULL COLLATE NOCASE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, skill),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_agent_skills_skill ON agent_skills(skill COLLATE NOCASE);
`);

router.get('/support/agents/skills', auth, support, (req, res) => {
  const agents = db.prepare(`
    SELECT u.id, u.name, u.email,
      COALESCE(a.status, 'available') AS availability,
      COALESCE(w.open_count, 0) AS open_tickets
    FROM users u
    LEFT JOIN agent_availability a ON a.user_id = u.id
    LEFT JOIN (
      SELECT assigned_to, COUNT(*) AS open_count FROM tickets
      WHERE status NOT IN ('Resolved', 'Closed') GROUP BY assigned_to
    ) w ON w.assigned_to = u.email
    WHERE u.role IN ('agent', 'admin')
    ORDER BY u.name
  `).all();
  const skills = db.prepare('SELECT user_id, skill FROM agent_skills ORDER BY skill').all();
  const byAgent = new Map();
  for (const item of skills) {
    if (!byAgent.has(item.user_id)) byAgent.set(item.user_id, []);
    byAgent.get(item.user_id).push(item.skill);
  }
  return res.json({ items: agents.map((agent) => ({ ...agent, skills: byAgent.get(agent.id) || [] })) });
});

router.put('/support/agents/:id/skills', auth, support, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Agent ID must be a positive integer.' });
  if (req.user.role !== 'admin' && req.user.id !== id) {
    return res.status(403).json({ error: 'You can only update your own skills.' });
  }
  const agent = db.prepare("SELECT id FROM users WHERE id = ? AND role IN ('agent', 'admin')").get(id);
  if (!agent) return res.status(404).json({ error: 'Support agent not found.' });
  const skills = normalizeSkills(req.body?.skills);
  if (!skills) return res.status(400).json({ error: 'Provide an array of up to 20 skills (each 2–40 characters).' });
  const save = db.transaction(() => {
    db.prepare('DELETE FROM agent_skills WHERE user_id = ?').run(id);
    const insert = db.prepare('INSERT INTO agent_skills(user_id, skill) VALUES(?, ?)');
    for (const skill of skills) insert.run(id, skill);
  });
  save();
  return res.json({ userId: id, skills });
});

router.get('/support/tickets/:id/assignment-recommendations', auth, support, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Ticket ID must be a positive integer.' });
  const ticket = db.prepare('SELECT id, category, priority, status FROM tickets WHERE id = ?').get(id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
  const agents = db.prepare(`
    SELECT u.id, u.name, u.email,
      COALESCE(a.status, 'available') AS availability,
      COALESCE(w.open_count, 0) AS openTickets
    FROM users u
    LEFT JOIN agent_availability a ON a.user_id = u.id
    LEFT JOIN (
      SELECT assigned_to, COUNT(*) AS open_count FROM tickets
      WHERE status NOT IN ('Resolved', 'Closed') GROUP BY assigned_to
    ) w ON w.assigned_to = u.email
    WHERE u.role IN ('agent', 'admin')
  `).all();
  const skills = db.prepare('SELECT user_id, skill FROM agent_skills').all();
  const skillMap = new Map();
  for (const item of skills) {
    if (!skillMap.has(item.user_id)) skillMap.set(item.user_id, []);
    skillMap.get(item.user_id).push(item.skill);
  }
  const ranked = rankAgents(agents.map((agent) => ({ ...agent, skills: skillMap.get(agent.id) || [] })), ticket.category);
  return res.json({ ticketId: id, category: ticket.category, recommendations: ranked });
});

module.exports = router;
