const jwt = require('jsonwebtoken');
const config = require('../config');

const ALGORITHM = 'HS256';

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: config.jwtExpiresIn,
  });
}

// Throws if the token is expired, tampered with or malformed.
function verifyToken(token) {
  // Pinning the algorithm stops a forged token from choosing a weaker one (e.g. "none").
  return jwt.verify(token, config.jwtSecret, { algorithms: [ALGORITHM] });
}

module.exports = { signToken, verifyToken };
