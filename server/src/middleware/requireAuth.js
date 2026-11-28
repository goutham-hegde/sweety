const HttpError = require('../utils/httpError');
const { verifyToken } = require('../utils/token');
const { COOKIE_NAME } = require('../utils/authCookie');

// Lets the request through only with a valid auth cookie, and sets req.user = { id, role }.
function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next(new HttpError(401, 'Not logged in.'));

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return next(new HttpError(401, 'Not logged in.'));
  }

  req.user = { id: payload.sub, role: payload.role };
  // Outside the try, so an error in a later handler is not reported as a 401.
  return next();
}

module.exports = requireAuth;
