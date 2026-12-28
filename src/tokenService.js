const jwt = require('jsonwebtoken');
const { loadConfig } = require('./config');

const { jwtSecret } = loadConfig();
const TOKEN_ISSUER = 'helpdeskpro-api';
const TOKEN_AUDIENCE = 'helpdeskpro-client';

function issueToken(user) {
  return jwt.sign(
    { sub: String(user.id) },
    jwtSecret,
    {
      expiresIn: '8h',
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE
    }
  );
}

function verifyToken(token) {
  return jwt.verify(token, jwtSecret, {
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    algorithms: ['HS256']
  });
}

module.exports = { issueToken, verifyToken, TOKEN_ISSUER, TOKEN_AUDIENCE };
