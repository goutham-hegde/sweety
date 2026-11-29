const config = require('../config');

const COOKIE_NAME = 'token';

// Keep in sync with JWT_EXPIRES_IN (default '1d'), so the cookie and the token expire together.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const baseOptions = {
  httpOnly: true, // JS in the browser can't read it (protects against XSS token theft)
  sameSite: 'lax', // not sent on cross-site POSTs (basic CSRF protection)
  secure: config.https, // HTTPS only when served over HTTPS (production); plain http on localhost
  path: '/',
};

function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, { ...baseOptions, maxAge: MAX_AGE_MS });
}

// clearCookie must get the same options as cookie(), or the browser keeps the old one.
function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, baseOptions);
}

module.exports = { COOKIE_NAME, setAuthCookie, clearAuthCookie };
