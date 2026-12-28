const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../database');
const { auth } = require('../middleware');
const { createRateLimiter } = require('../rateLimit');
const { validateRegistration, validateLogin } = require('../validation');
const { issueToken } = require('../tokenService');
const { validateProfile } = require('../profileValidation');
const { validatePasswordChange } = require('../passwordPolicy');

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
    return res.status(201).json({ user, token: issueToken(user) });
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
  return res.json({ user, token: issueToken(user) });
});

router.get('/me', auth, (req, res) => res.json({ user: req.user }));

router.post('/password', auth, (req, res) => {
  const validation = validatePasswordChange(req.body);
  if (!validation.valid) return res.status(400).json({ error: 'Please correct the password fields.', details: validation.errors });
  const account = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(validation.value.currentPassword, account.password)) return res.status(400).json({ error: 'Current password is incorrect.' });
  db.prepare('UPDATE users SET password = ? WHERE id = ?').run(bcrypt.hashSync(validation.value.newPassword, 12), req.user.id);
  return res.json({ message: 'Password updated. Please sign in again on other devices.' });
});

router.patch('/profile', auth, (req, res) => {
  const validation = validateProfile(req.body);
  if (!validation.valid) return res.status(400).json({ error: 'Please correct the profile fields.', details: validation.errors });
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(validation.value.name, req.user.id);
  const user = db.prepare('SELECT id, name, email, role FROM users WHERE id = ?').get(req.user.id);
  return res.json({ user });
});

module.exports = router;
