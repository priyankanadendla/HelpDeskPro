const jwt = require('jsonwebtoken');
const { loadConfig } = require('./config');

const { jwtSecret: SECRET } = loadConfig();

function auth(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';
    if (!authorization.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Please sign in again.' });
    }

    req.user = jwt.verify(authorization.slice(7), SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: 'Please sign in again.' });
  }
}

function admin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  return next();
}

module.exports = { auth, admin, SECRET };
