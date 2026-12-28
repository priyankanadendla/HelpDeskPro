const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { SECRET, auth } = require('../middleware');
const { createRateLimiter } = require('../rateLimit');
const { validateRegistration, validateLogin } = require('../validation');

const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });

router.post('/register', authLimiter, (req, res) => {
  const validation = validateRegistration(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      error: 'Please correct the highlighted fields.',
      details: validation.errors
    });
  }

  const { name, email, password } = validation.value;
  try {
    const result = db.prepare(
      'INSERT INTO users(name, email, password) VALUES(?, ?, ?)'
    ).run(name, email, bcrypt.hashSync(password, 12));

    const user = { id: result.lastInsertRowid, name, email, role: 'user' };
    const token = jwt.sign(user, SECRET, { expiresIn: '7d' });
    return res.status(201).json({ user, token });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Email already registered.' });
    }
    throw error;
  }
});

router.post('/login', authLimiter, (req, res) => {
  const validation = validateLogin(req.body);
  if (!validation.valid) {
    return res.status(400).json({
      error: 'Please provide a valid email and password.',
      details: validation.errors
    });
  }

  const { email, password } = validation.value;
  const account = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!account || !bcrypt.compareSync(password, account.password)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role
  };
  const token = jwt.sign(user, SECRET, { expiresIn: '7d' });
  return res.json({ user, token });
});

router.get('/me', auth, (req, res) => res.json({ user: req.user }));

module.exports = router;
