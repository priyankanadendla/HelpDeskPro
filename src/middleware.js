const db = require('./database');
const { verifyToken } = require('./tokenService');

function auth(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';
    if (!authorization.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Please sign in again.' });
    }

    const claims = verifyToken(authorization.slice(7));
    const userId = Number(claims.sub);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return res.status(401).json({ error: 'Please sign in again.' });
    }

    const account = db.prepare(
      'SELECT id, name, email, role FROM users WHERE id = ?'
    ).get(userId);

    if (!account) {
      return res.status(401).json({ error: 'Please sign in again.' });
    }

    req.user = account;
    return next();
  } catch {
    return res.status(401).json({ error: 'Please sign in again.' });
  }
}

function support(req, res, next) {
  if (!['admin', 'agent'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Support team access required.' });
  }
  return next();
}

function admin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  return next();
}

module.exports = { auth, admin, support };
